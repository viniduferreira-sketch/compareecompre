import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  alertConfirmUrl, alertSignupAction, confirmationResendAllowed, confirmTokenSchema, pendingAlertExpired,
  PRODUCT_ALERT_CONSENT_VERSION, productPriceAlertSchema,
} from "./product-price-alerts";
import { getProductDetail, productInCatalog } from "./product-detail.functions";
import { publicProductId, toObjectId } from "./product-code";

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
      // The page sends the public product code; alerts are stored by the internal ID, as before.
      const productId = toObjectId(data.productId);
      if (!(await productInCatalog(productId))) return { success: false, error: "Este produto está indisponível no momento." };
      const product = await getProductDetail({ data: { id: productId } });
      if (!product || product.status === "unavailable" || !product.price || product.price <= 0) {
        return { success: false, error: "Este produto está indisponível no momento." };
      }
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const existing = await db.from("product_price_alerts").select("id,status,confirmation_sent_at").eq("email", data.email).eq("product_id", productId).maybeSingle();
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
          email: data.email, product_id: productId, product_title: product.title, store: product.store,
          reference_price: product.price, consent_at: now, consent_text_version: PRODUCT_ALERT_CONSENT_VERSION,
          status: "pending", confirm_token_hash: tokenHash, confirmation_requested_at: now,
        }, { onConflict: "email,product_id", ignoreDuplicates: true }).select("id");
        if (error) throw new Error("insert failed");
        alertId = inserted?.[0]?.id ?? null;
        if (!alertId) return { success: true }; // A parallel request created it and sends its own e-mail.
      } else if (alertId) {
        // Existing alert (cancelled or active): never change it here. Store a separate reconfirmation token;
        // reactivation only happens when the owner of the e-mail uses the link.
        const { error } = await db.from("product_price_alerts").update({ reconfirm_token_hash: tokenHash, reconfirm_requested_at: now }).eq("id", alertId);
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
    const now = new Date().toISOString();
    if (!alert) {
      // Reconfirmation of an existing alert requested by a new signup: applied only now, by the e-mail owner.
      const { data: re, error: reError } = await db.from("product_price_alerts")
        .select("id,status,product_id,product_title,reconfirm_requested_at").eq("reconfirm_token_hash", tokenHash).maybeSingle();
      if (reError) throw new Error("Não foi possível confirmar o alerta agora. Tente novamente.");
      if (!re || pendingAlertExpired(re.reconfirm_requested_at)) return { status: "invalid" };
      const product = re.status === "active" ? null : await getProductDetail({ data: { id: re.product_id } }).catch(() => null);
      const reactivate = re.status !== "active" && product?.price && product.price > 0 ? {
        status: "active", cancelled_at: null, confirmed_at: now, reference_price: product.price, product_title: product.title, store: product.store,
        consent_at: now, consent_text_version: PRODUCT_ALERT_CONSENT_VERSION,
      } : re.status === "active" ? {} : null;
      if (!reactivate) return { status: "invalid" };
      const { error: upError } = await db.from("product_price_alerts").update({
        ...reactivate, reconfirm_token_hash: null, reconfirm_requested_at: null, updated_at: now,
      }).eq("id", re.id);
      if (upError) throw new Error("Não foi possível confirmar o alerta agora. Tente novamente.");
      return { status: "confirmed", productId: publicProductId(re.product_id, product?.title ?? re.product_title), productTitle: product?.title ?? re.product_title };
    }
    if (alert.status === "cancelled") return { status: "invalid" };
    if (alert.status === "pending" && pendingAlertExpired(alert.confirmation_requested_at)) return { status: "invalid" };
    const { error: updateError } = await db.from("product_price_alerts").update({
      status: "active", confirm_token_hash: null, updated_at: now,
      ...(alert.status === "pending" ? { confirmed_at: now } : {}),
    }).eq("id", alert.id);
    if (updateError) throw new Error("Não foi possível confirmar o alerta agora. Tente novamente.");
    return { status: "confirmed", productId: publicProductId(alert.product_id, alert.product_title), productTitle: alert.product_title };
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
