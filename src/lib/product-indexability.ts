/** Active, fresh, visible products are indexable unless an admin explicitly opted the page out. */
export const PRODUCT_INDEXING_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const PRODUCT_SEO_ATTRIBUTES = ["objectID", "status", "inStock", "last_synced_at", "qa", "reviews", "price_history", "site_hidden", "quality_status", "price_review_status", "medicine", "group_key", "price"];
type RecordData = Record<string, unknown>;
const rows = (value: unknown): RecordData[] => Array.isArray(value)
  ? value.filter((item): item is RecordData => !!item && typeof item === "object") : [];

export function realPriceHistory(record: RecordData) {
  return rows(record["price_history"]).flatMap(point => {
    const date = typeof point["date"] === "string" ? point["date"] : "";
    const price = point["price"];
    return date && Number.isFinite(Date.parse(date)) && typeof price === "number" && price > 0
      ? [{ date, price, ...(typeof point["store"] === "string" ? { store: point["store"] } : {}) }] : [];
  }).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

export function hasRealPriceHistory(points: Array<{ date: string; price: number }>) {
  return new Set(points.filter(point => point.price > 0 && Number.isFinite(Date.parse(point.date)))
    .map(point => new Date(point.date).toISOString().slice(0, 10))).size >= 2;
}

export function productIndexability(record: RecordData, now = Date.now(), permitirIndex = true) {
  const updated = typeof record["last_synced_at"] === "string" ? Date.parse(record["last_synced_at"]) : NaN;
  const stale = Number.isFinite(updated) && now - updated > PRODUCT_INDEXING_MAX_AGE_MS;
  const unavailable = record["status"] === "unavailable" || record["inStock"] === false || stale;
  const history = realPriceHistory(record);
  const hidden = record["site_hidden"] === true || record["medicine"] === true || record["quality_status"] === "rejected" || record["price_review_status"] === "pending";
  return { indexable: permitirIndex !== false && !unavailable && !hidden, unavailable, stale, history };
}