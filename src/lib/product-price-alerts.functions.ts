import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  alertConfirmUrl, alertSignupAction, confirmationResendAllowed, confirmTokenSchema, pendingAlertExpired,
  PRODUCT_ALERT_CONSENT_VERSION, productPriceAlertSchema,
} from "./product-price-alerts";
import { getProductDetail } from "./product-detail.functions";

const CONFIRM_SEND_ERROR = "Não foi possível enviar o e-mail de confirmação agora. Tente novamente mais tarde.";

function base64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Public intake: validates consent, reads the product's current price server-side (never from the browser)
 * and reuses an existing alert for the same e-mail and product instead of creating another.
 * New or reactivated alerts stay pending until the "Confirme seu alerta" link is used; the answer is the
 * same whether or not an alert already existed, so no registration details leak.
 */
export const createProductPriceAlert = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => productPriceAlertSchema.parse(input))
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    setResponseHeader("Cache-Control", "no-store");
    try {
      const product = await getProductDetail({ data: { id: data.productId } });
      if (!product || product.status === "unavailable" || !product.price || product.price <= 0) {
        return { success: false, error: "Este produto está indisponível no momento." };
      }
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const existing = await db.from("product_price_alerts").select("id,status,confirmation_sent_at").eq("email", data.email).eq("product_id", data.productId).maybeSingle();
      if (existing.error) throw new Error("read failed");
      // Repeated submissions within a few minutes reuse the e-mail already sent.
      if (existing.data && !confirmationResendAllowed(existing.data.confirmation_sent_at)) return { success: true };

      const token = base64Url(crypto.getRandomValues(new Uint8Array(32)));
      const tokenHash = await hashToken(token);
      const now = new Date().toISOString();
      const action = alertSignupAction(existing.data);
      let alertId = existing.data?.id ?? null;
      if (action === "create") {
        const { data: inserted, error } = await db.from("product_price_alerts").upsert({
          email: data.email, product_id: data.productId, product_title: product.title, store: product.store,
          reference_price: product.price, consent_at: now, consent_text_version: PRODUCT_ALERT_CONSENT_VERSION,
          status: "pending", confirm_token_hash: tokenHash, confirmation_requested_at: now,
        }, { onConflict: "email,product_id", ignoreDuplicates: true }).select("id");
        if (error) throw new Error("insert failed");
        alertId = inserted?.[0]?.id ?? null;
        if (!alertId) return { success: true }; // A parallel request created it and sends its own e-mail.
      } else if (action === "reactivate" && alertId) {
        const { error } = await db.from("product_price_alerts").update({
          status: "pending", cancelled_at: null, reference_price: product.price, product_title: product.title, store: product.store,
          consent_at: now, consent_text_version: PRODUCT_ALERT_CONSENT_VERSION, updated_at: now,
          confirm_token_hash: tokenHash, confirmation_requested_at: now,
        }).eq("id", alertId);
        if (error) throw new Error("update failed");
      } else if (alertId) {
        // Already active: keep it as is; the new link only reconfirms it.
        const { error } = await db.from("product_price_alerts").update({ confirm_token_hash: tokenHash, updated_at: now }).eq("id", alertId);
        if (error) throw new Error("update failed");
      }
      if (!alertId) throw new Error("missing alert");

      const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
      let sent: Awaited<ReturnType<typeof sendTemplateEmail>>;
      try {
        sent = await sendTemplateEmail("price-alert-confirm", data.email, {
          templateData: { productTitle: product.title, store: product.store, confirmUrl: alertConfirmUrl(token) },
          idempotencyKey: `price-alert-confirm-${alertId}-${tokenHash.slice(0, 16)}`,
        });
      } catch {
        console.error("Price alert confirmation e-mail failed", alertId);
        return { success: false, error: CONFIRM_SEND_ERROR };
      }
      if (!sent.sent) return { success: false, error: "Não foi possível enviar e-mails para este endereço." };
      await db.from("product_price_alerts").update({ confirmation_sent_at: new Date().toISOString() }).eq("id", alertId);
      return { success: true };
    } catch {
      console.error("Product price alert could not be saved");
      return { success: false, error: "Não foi possível criar o alerta agora. Tente novamente." };
    }
  });

/** Public: the single-use link from "Confirme seu alerta" activates the alert if it is within the 7-day window. */
export const confirmProductPriceAlert = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => confirmTokenSchema.parse(input))
  .handler(async ({ data }): Promise<{ status: "confirmed"; productId: string; productTitle: string } | { status: "invalid" }> => {
    setResponseHeader("Cache-Control", "no-store");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const tokenHash = await hashToken(data.token);
    const { data: alert, error } = await db.from("product_price_alerts")
      .select("id,status,product_id,product_title,confirmation_requested_at").eq("confirm_token_hash", tokenHash).maybeSingle();
    if (error) throw new Error("Não foi possível confirmar o alerta agora. Tente novamente.");
    if (!alert || alert.status === "cancelled") return { status: "invalid" };
    if (alert.status === "pending" && pendingAlertExpired(alert.confirmation_requested_at)) return { status: "invalid" };
    const now = new Date().toISOString();
    const { error: updateError } = await db.from("product_price_alerts").update({
      status: "active", confirm_token_hash: null, updated_at: now,
      ...(alert.status === "pending" ? { confirmed_at: now } : {}),
    }).eq("id", alert.id);
    if (updateError) throw new Error("Não foi possível confirmar o alerta agora. Tente novamente.");
    return { status: "confirmed", productId: alert.product_id, productTitle: alert.product_title };
  });

export const getProductPriceAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ offset: z.number().int().min(0).max(100000) }).parse(input))
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { data: rows, error } = await context.supabase.rpc("admin_product_price_alerts", { _limit: 100, _offset: data.offset });
    if (error) throw new Error(error.message.includes("Forbidden") ? "Acesso restrito ao administrador." : "Não foi possível ler os alertas.");
    return { rows: (rows ?? []).map(({ total: _total, ...row }) => row), total: Number(rows?.[0]?.total ?? 0) };
  });
