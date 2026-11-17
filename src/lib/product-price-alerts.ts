import { z } from "zod";

/** Version of the consent text shown in the product-page alert form. */
export const PRODUCT_ALERT_CONSENT_VERSION = "2026-11-17-produto-v1";
/** Alert fires when the price falls at least this fraction below the reference price. */
export const PRICE_ALERT_MIN_DROP = 0.05;

export const productPriceAlertSchema = z.object({
  email: z.string().trim().max(254).email().transform((email) => email.toLowerCase()),
  consent: z.literal(true),
  productId: z.string().min(3).max(130).regex(/^[\w.-]+$/),
});

/** True when the current price is at least 5% below the reference price. */
export function priceDropReached(referencePrice: number, currentPrice: number) {
  if (!(referencePrice > 0) || !(currentPrice > 0)) return false;
  return currentPrice <= referencePrice * (1 - PRICE_ALERT_MIN_DROP) + 1e-9;
}

/** Percentage drop rounded to a whole number, for the e-mail text. */
export function dropPercent(referencePrice: number, currentPrice: number) {
  return Math.round((1 - currentPrice / referencePrice) * 100);
}

export type ExistingAlert = { id: string; status: string } | null;

/** What to do with a signup: keep an existing active alert, reactivate a cancelled one, or create a new one. */
export function alertSignupAction(existing: ExistingAlert): "keep" | "reactivate" | "create" {
  if (!existing) return "create";
  return existing.status === "active" ? "keep" : "reactivate";
}

export type AlertCheckInput = { referencePrice: number; currentPrice: number | null; available: boolean };

/** A check notifies only for an available product whose price fell 5% or more below the last reference. */
export function alertCheckAction({ referencePrice, currentPrice, available }: AlertCheckInput): "notify" | "wait" {
  if (!available || currentPrice == null) return "wait";
  return priceDropReached(referencePrice, currentPrice) ? "notify" : "wait";
}

/** Public product link used in alert e-mails. */
export function productAlertUrl(productId: string) {
  return `https://compareecompre.com/produto/${encodeURIComponent(productId)}`;
}
