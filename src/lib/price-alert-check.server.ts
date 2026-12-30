import { EmailAPIError } from "@lovable.dev/email-js";

import { alertCheckAction, dropPercent, PRICE_ALERT_CONFIRM_DAYS, productAlertUrl } from "./product-price-alerts";

// Server-only: checks active product price alerts and sends one e-mail per alert whose price fell 5% or more.

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const when = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

type AlertRow = {
  id: string; email: string; product_id: string; product_title: string; store: string;
  reference_price: number; notifications_sent: number;
};

export type PriceAlertCheckResult = { checked: number; notified: number; suppressed: number; failed: number; stopped?: string };

/** Oldest-checked alerts first, bounded per run so one invocation stays short; each product is looked up once. */
export async function checkPriceAlerts({ limit = 100 }: { limit?: number } = {}): Promise<PriceAlertCheckResult> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { getProductDetail } = await import("./product-detail.functions");
  const { sendTemplateEmail } = await import("./email-templates/send-email");

  const { data, error } = await db.from("product_price_alerts")
    .select("id,email,product_id,product_title,store,reference_price,notifications_sent")
    .eq("status", "active").order("last_checked_at", { ascending: true, nullsFirst: true }).limit(limit);
  if (error) throw new Error("Could not read price alerts");
  const alerts = (data ?? []) as AlertRow[];
  const result: PriceAlertCheckResult = { checked: 0, notified: 0, suppressed: 0, failed: 0 };

  const byProduct = new Map<string, AlertRow[]>();
  for (const alert of alerts) byProduct.set(alert.product_id, [...(byProduct.get(alert.product_id) ?? []), alert]);

  for (const [productId, productAlerts] of byProduct) {
    let detail: Awaited<ReturnType<typeof getProductDetail>> = null;
    try {
      detail = await getProductDetail({ data: { id: productId } });
    } catch {
      console.error("Price alert product lookup failed", productId);
      result.failed += productAlerts.length;
      continue;
    }
    const available = Boolean(detail && detail.status !== "unavailable");
    const currentPrice = available && detail?.price && detail.price > 0 ? detail.price : null;

    for (const alert of productAlerts) {
      const now = new Date().toISOString();
      result.checked += 1;
      const referencePrice = Number(alert.reference_price);
      if (alertCheckAction({ referencePrice, currentPrice, available }) === "wait" || !detail || currentPrice == null) {
        await db.from("product_price_alerts").update({ last_checked_at: now }).eq("id", alert.id);
        continue;
      }
      try {
        const sent = await sendTemplateEmail("price-drop-alert", alert.email, {
          templateData: {
            productTitle: detail.title || alert.product_title,
            store: detail.store || alert.store,
            previousPrice: brl.format(referencePrice),
            currentPrice: brl.format(currentPrice),
            dropPercent: dropPercent(referencePrice, currentPrice),
            productUrl: productAlertUrl(detail.id),
            checkedAt: when.format(new Date(detail.last_synced_at ?? now)).replace(", ", " às "),
          },
          idempotencyKey: `price-drop-alert-${alert.id}-${Math.round(currentPrice * 100)}`,
        });
        if (!sent.sent) {
          // Recipient unsubscribed, bounced or complained earlier: stop this alert instead of retrying.
          result.suppressed += 1;
          await db.from("product_price_alerts").update({ status: "cancelled", cancelled_at: now, last_checked_at: now, updated_at: now }).eq("id", alert.id);
          continue;
        }
        result.notified += 1;
        // The notified price becomes the new reference, so the next e-mail needs another 5% drop.
        await db.from("product_price_alerts").update({
          reference_price: currentPrice, last_notified_at: now, last_notified_price: currentPrice,
          notifications_sent: (alert.notifications_sent ?? 0) + 1, last_checked_at: now, updated_at: now,
        }).eq("id", alert.id);
      } catch (sendError) {
        if (sendError instanceof EmailAPIError && (sendError.status === 429 || sendError.code === "domain_not_verified" || sendError.code === "emails_disabled")) {
          // Server-side state: leave the alert untouched so the next run tries again.
          result.stopped = sendError.status === 429 ? "rate_limited" : (sendError.code ?? "email_error");
          return result;
        }
        console.error("Price alert e-mail failed", alert.id);
        result.failed += 1;
      }
    }
  }
  return result;
}

/** Cancels every active alert for an address after an unsubscribe, bounce or spam complaint. */
export async function cancelAlertsForEmail(email: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();
  const { error } = await db.from("product_price_alerts")
    .update({ status: "cancelled", cancelled_at: now, updated_at: now })
    .eq("email", email.trim().toLowerCase()).eq("status", "active");
  if (error) throw new Error("Could not cancel price alerts");
}

/** Deletes pending alerts whose confirmation was requested more than 7 days ago. */
export async function deleteExpiredPendingAlerts() {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const cutoff = new Date(Date.now() - PRICE_ALERT_CONFIRM_DAYS * 86_400_000).toISOString();
  const { data, error } = await db.from("product_price_alerts").delete()
    .eq("status", "pending").or(`confirmation_requested_at.lt.${cutoff},confirmation_requested_at.is.null`).select("id");
  if (error) throw new Error("Could not delete expired pending alerts");
  return data?.length ?? 0;
}
