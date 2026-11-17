import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { alertSignupAction, PRODUCT_ALERT_CONSENT_VERSION, productPriceAlertSchema } from "./product-price-alerts";
import { getProductDetail } from "./product-detail.functions";

/**
 * Public intake: validates consent, reads the product's current price server-side (never from the browser)
 * and reuses an existing alert for the same e-mail and product instead of creating another.
 * The answer is the same whether or not an alert already existed, so no registration details leak.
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
      const existing = await db.from("product_price_alerts").select("id,status").eq("email", data.email).eq("product_id", data.productId).maybeSingle();
      if (existing.error) throw new Error("read failed");
      const now = new Date().toISOString();
      const action = alertSignupAction(existing.data);
      if (action === "create") {
        const { error } = await db.from("product_price_alerts").upsert({
          email: data.email, product_id: data.productId, product_title: product.title, store: product.store,
          reference_price: product.price, consent_at: now, consent_text_version: PRODUCT_ALERT_CONSENT_VERSION,
        }, { onConflict: "email,product_id", ignoreDuplicates: true });
        if (error) throw new Error("insert failed");
      } else if (action === "reactivate" && existing.data) {
        const { error } = await db.from("product_price_alerts").update({
          status: "active", cancelled_at: null, reference_price: product.price, product_title: product.title, store: product.store,
          consent_at: now, consent_text_version: PRODUCT_ALERT_CONSENT_VERSION, updated_at: now,
        }).eq("id", existing.data.id);
        if (error) throw new Error("update failed");
      }
      return { success: true };
    } catch {
      console.error("Product price alert could not be saved");
      return { success: false, error: "Não foi possível criar o alerta agora. Tente novamente." };
    }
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
