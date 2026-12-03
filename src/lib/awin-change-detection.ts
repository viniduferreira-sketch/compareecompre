/** Fields whose change makes an Awin product worth rewriting (database + search index). */
export const AWIN_CHANGE_FIELDS = ['price', 'originalPrice', 'inStock', 'status', 'imageUrl', 'title', 'affiliateUrl'] as const;

type Comparable = Partial<Record<(typeof AWIN_CHANGE_FIELDS)[number], unknown>>;

const norm = (v: unknown) => (v === undefined || v === '' ? null : typeof v === 'number' ? Math.round(v * 100) / 100 : v);

/** True when the feed product differs from the stored one in any tracked field, or was never stored. */
export function awinProductChanged(next: Comparable, stored: Comparable | undefined): boolean {
  if (!stored) return true;
  return AWIN_CHANGE_FIELDS.some(field => norm(next[field]) !== norm(stored[field]));
}

/** Splits a batch into products to rewrite and unchanged products that only get their verification time refreshed. */
export function splitAwinChanges<T extends Comparable & { objectID: string }>(products: T[], stored: Map<string, Comparable>) {
  const changed: T[] = [], unchanged: T[] = [];
  for (const product of products) (awinProductChanged(product, stored.get(product.objectID)) ? changed : unchanged).push(product);
  return { changed, unchanged };
}
