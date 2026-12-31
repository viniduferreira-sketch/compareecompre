/** Summary and chart helpers for persisted price history; pure so the product page and tests share the same rules. */
export type PricePoint = { date: string; price: number };

export const PRICE_STATS_MIN_DAYS = 3;

/** Keeps the last valid price registered on each calendar day (UTC), oldest first. */
export function dailyClosingPrices(points: PricePoint[]) {
  const byDay = new Map<string, { day: string; ts: number; price: number }>();
  for (const point of points) {
    const ts = Date.parse(point.date);
    if (!Number.isFinite(ts) || !(point.price > 0)) continue;
    const day = new Date(ts).toISOString().slice(0, 10);
    const current = byDay.get(day);
    if (!current || ts >= current.ts) byDay.set(day, { day, ts, price: point.price });
  }
  return [...byDay.values()].sort((a, b) => a.ts - b.ts);
}

/** Lowest, highest and average registered price, only with prices on at least three different days. */
export function priceHistoryStats(points: PricePoint[], currentPrice: number | null | undefined) {
  const daily = dailyClosingPrices(points);
  if (daily.length < PRICE_STATS_MIN_DAYS) return null;
  const prices = daily.map(item => item.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const average = prices.reduce((sum, price) => sum + price, 0) / prices.length;
  const valid = typeof currentPrice === "number" && Number.isFinite(currentPrice) && currentPrice > 0;
  const diffPercent = valid ? Math.round(((currentPrice - average) / average) * 100) : null;
  return { min, max, average, days: daily.length, diffPercent };
}

export function averageComparisonText(diffPercent: number | null) {
  if (diffPercent === null) return null;
  if (diffPercent === 0) return "Preço atual igual à média registrada";
  return `Preço atual ${Math.abs(diffPercent)}% ${diffPercent < 0 ? "abaixo" : "acima"} da média registrada`;
}

/** Short verdict next to the price, e.g. "Preço 12% abaixo da média". */
export function priceVerdictText(diffPercent: number | null) {
  if (diffPercent === null) return null;
  if (diffPercent === 0) return "Preço igual à média";
  return `Preço ${Math.abs(diffPercent)}% ${diffPercent < 0 ? "abaixo" : "acima"} da média`;
}

/** Y-axis range hugging the registered prices instead of starting at R$ 0. */
export function priceAxisDomain(prices: number[]): [number, number] {
  const valid = prices.filter(price => Number.isFinite(price) && price > 0);
  if (!valid.length) return [0, 1];
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const pad = max > min ? (max - min) * 0.1 : Math.max(min * 0.05, 1);
  return [Math.max(0, Math.floor(min - pad)), Math.ceil(max + pad)];
}

/** Days of our own price history needed before the site judges a discount. */
export const DISCOUNT_VERDICT_MIN_DAYS = 7;

export type DiscountVerdict = { kind: "real" | "inflated"; label: string; detail: string };

/**
 * "Desconto real" seal, from our own registered prices (never the store's word):
 * - real: today's price is at least 5% below the average we registered (7+ days of history);
 * - inflated: the store shows a "de" price at least 10% above the highest price we ever registered,
 *   and today's price is not below our average, so the announced discount never existed in our records.
 * Anything else gets no seal.
 */
export function discountVerdict(points: PricePoint[], currentPrice: number | null | undefined, originalPrice?: number | null): DiscountVerdict | null {
  const stats = priceHistoryStats(points, currentPrice);
  if (!stats || stats.days < DISCOUNT_VERDICT_MIN_DAYS || !(typeof currentPrice === "number" && currentPrice > 0)) return null;
  const belowAverage = Math.round((1 - currentPrice / stats.average) * 100);
  if (belowAverage >= 5) {
    return { kind: "real", label: "Desconto real", detail: `${belowAverage}% abaixo da média dos últimos ${stats.days} dias que registramos.` };
  }
  if (typeof originalPrice === "number" && originalPrice > currentPrice && originalPrice >= stats.max * 1.1 && currentPrice >= stats.average * 0.97) {
    return { kind: "inflated", label: "Desconto inflado", detail: `O preço "de" anunciado pela loja nunca apareceu nos ${stats.days} dias que registramos; o maior foi ${stats.max.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.` };
  }
  return null;
}
