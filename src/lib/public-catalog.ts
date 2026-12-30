import type { CatalogRequest, CatalogResponse, FilterNode } from './catalog-filter';
import { outboundPath, publicProductId, toObjectId } from './product-code';

/**
 * Boundary between the catalogue and the browser. Everything the public search returns goes through
 * publicCatalogResults, so no page, listing or embedded JSON receives the partner network, its links or its IDs:
 * - objectID becomes /produto/<name>-<code> (publicProductId);
 * - affiliateUrl becomes the site's own /ir/<code> route, which redirects on the server;
 * - network fields (source, aw_*, merchant IDs, network keys) are removed;
 * - group_key keeps its role (same group, same value) but as an opaque value.
 * Incoming filters on objectID accept the public form and are translated back to internal IDs.
 */

const HIDDEN_FIELDS = new Set([
  'source', 'merchant_id', 'data_feed_id', 'merchant_product_id', 'organizationId', 'itemId', 'deep_link',
  'affiliate_url', 'quality_reason', 'price_review_status', 'network', 'partner', 'external_id',
]);
const HIDDEN_PREFIXES = ['aw_', 'awin_', 'lomadee', 'ml_', 'meli_'];
const HIDDEN_FACETS = new Set(['source', 'merchant_id', 'organizationId']);

function opaque(value: string): string {
  // FNV-1a, two lanes: stable, short and without the original text.
  let a = 0x811c9dc5, b = 0x01000193 ^ value.length;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995);
  }
  return `g${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

/**
 * Store logos: /logos/<network>-<store>.<ext> is answered as /logos/lojas/<store>.<ext> (same file, copied there),
 * and partner-hosted logo images that name the network are dropped so cards use the registered logo or initials.
 */
export function publicLogoUrl<T extends string | null | undefined>(url: T): T | null {
  if (typeof url !== 'string' || !url) return url;
  const local = /^\/logos\/(?:awin|lomadee|mercadolivre)-([\w.-]+)$/.exec(url);
  if (local) return `/logos/lojas/${local[1]}` as T;
  return /awin|lomadee|zanox|productserve/i.test(url) ? null : url;
}
const LOGO_FIELDS = new Set(['storeLogoUrl', 'merchant_logo', 'store_logo', 'logo_url']);

const isHidden = (key: string) => HIDDEN_FIELDS.has(key) || HIDDEN_PREFIXES.some(prefix => key.startsWith(prefix));

/** One product record as the browser may see it. */
export function publicHit<T>(hit: T): T {
  if (!hit || typeof hit !== 'object') return hit;
  const input = hit as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const internalId = typeof input['objectID'] === 'string' ? toObjectId(input['objectID']) : null;
  const title = typeof input['title'] === 'string' ? input['title'] : typeof input['grouped_title'] === 'string' ? input['grouped_title'] : null;
  for (const [key, value] of Object.entries(input)) {
    if (isHidden(key)) continue;
    if (key === 'objectID' && internalId) out[key] = publicProductId(internalId, title);
    else if (key === 'affiliateUrl') out[key] = internalId && value ? outboundPath(internalId) : '';
    else if (LOGO_FIELDS.has(key)) out[key] = publicLogoUrl(value as string | null | undefined);
    else if (key === 'group_key') out[key] = typeof value === 'string' && value ? opaque(value) : value;
    else if (key === '_highlightResult' || key === '_snippetResult') continue;
    else out[key] = value;
  }
  return out as T;
}

export function publicCatalogResults<T>(results: Array<CatalogResponse<T>>): Array<CatalogResponse<T>> {
  return results.map(result => {
    const facets = result.facets ? Object.fromEntries(Object.entries(result.facets).filter(([name]) => !HIDDEN_FACETS.has(name))) : result.facets;
    return { ...result, hits: (result.hits ?? []).map(publicHit), ...(facets ? { facets } : {}) };
  });
}

function internalNode(node: FilterNode | undefined): FilterNode | undefined {
  if (!node) return node;
  if ('and' in node) return { and: node.and.map(n => internalNode(n)!) };
  if ('or' in node) return { or: node.or.map(n => internalNode(n)!) };
  if ('not' in node) return { not: internalNode(node.not)! };
  return node.f === 'objectID' ? { ...node, v: toObjectId(node.v) } : node;
}

/** Translates public product IDs in filters back to the internal IDs the database holds. */
export function internalCatalogRequests(requests: CatalogRequest[]): CatalogRequest[] {
  return requests.map(request => {
    const out: CatalogRequest = { ...request };
    for (const key of ['where', 'boost', 'prefer', 'demote'] as const) {
      const node = internalNode(request[key]);
      if (node) out[key] = node;
    }
    if (request.counts) out.counts = request.counts.map(n => internalNode(n)!);
    return out;
  });
}
