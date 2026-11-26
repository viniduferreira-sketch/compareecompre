import { isSharedGroup, pickCanonicalId, type CanonicalMember } from './product-canonical';
import { productIndexability } from './product-indexability';

/** Google allows 50,000 URLs per sitemap; stay below it so growth never breaks a file. */
export const PRODUCTS_PER_SITEMAP = 45000;

export type SitemapProductHit = CanonicalMember & Record<string, unknown>;
export type SitemapProduct = { id: string; lastmod?: string };

/**
 * Indexable product pages only: same policy as the page's robots tag, and for variant
 * groups only the canonical member, so every listed URL is a 200, index, self-canonical page.
 */
export function selectSitemapProducts(hits: SitemapProductHit[], now = Date.now()): SitemapProduct[] {
  const groups = new Map<string, SitemapProductHit[]>();
  for (const hit of hits) if (isSharedGroup(hit['group_key'])) {
    const list = groups.get(hit['group_key']) ?? [];
    list.push(hit);
    groups.set(hit['group_key'], list);
  }
  const out: SitemapProduct[] = [];
  for (const hit of hits) {
    if (!/^[\w.-]{3,130}$/.test(hit.objectID)) continue;
    if (!productIndexability(hit, now, true).indexable) continue;
    const group = isSharedGroup(hit['group_key']) ? groups.get(hit['group_key']) : undefined;
    if (group && pickCanonicalId(group, hit.objectID) !== hit.objectID) continue;
    const synced = typeof hit['last_synced_at'] === 'string' && Number.isFinite(Date.parse(hit['last_synced_at'])) ? new Date(hit['last_synced_at']).toISOString() : undefined;
    out.push(synced ? { id: hit.objectID, lastmod: synced } : { id: hit.objectID });
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export const productSitemapCount = (total: number) => Math.ceil(total / PRODUCTS_PER_SITEMAP);
export const productSitemapPage = (products: SitemapProduct[], page: number) =>
  products.slice((page - 1) * PRODUCTS_PER_SITEMAP, page * PRODUCTS_PER_SITEMAP);

export function sitemapIndexXML(baseURL: string, paths: string[]) {
  const items = paths.map(path => `<sitemap><loc>${new URL(path, baseURL).href}</loc></sitemap>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${items}</sitemapindex>`;
}
