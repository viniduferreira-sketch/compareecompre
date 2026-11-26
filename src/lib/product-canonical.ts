/** A group member as read from the search index for canonical selection. */
export type CanonicalMember = { objectID: string; price?: unknown; status?: unknown; site_hidden?: unknown; quality_status?: unknown; price_review_status?: unknown };

export function isSharedGroup(groupKey: unknown): groupKey is string {
  return typeof groupKey === "string" && groupKey !== "" && !groupKey.startsWith("single:");
}

/**
 * Canonical page of a variant group: the cheapest visible member with a valid price;
 * ties and price-less groups fall back to the smallest objectID so every member picks the same URL.
 */
export function pickCanonicalId(members: CanonicalMember[], fallbackId: string): string {
  const visible = members.filter((m) => m.site_hidden !== true && m.quality_status !== "rejected" && m.price_review_status !== "pending" && m.status !== "unavailable");
  const pool = visible.length ? visible : members;
  if (!pool.length) return fallbackId;
  const price = (m: CanonicalMember) => (typeof m.price === "number" && Number.isFinite(m.price) && m.price > 0 ? m.price : Infinity);
  return [...pool].sort((a, b) => price(a) - price(b) || (a.objectID < b.objectID ? -1 : a.objectID > b.objectID ? 1 : 0))[0]!.objectID;
}
