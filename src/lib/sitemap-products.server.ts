import { blogPublicClient } from './blog-public.server';
import { getAlgoliaIndexingConfig } from './algolia-indexing.server';
import { PRODUCT_SEO_ATTRIBUTES } from './product-indexability';

type PricePoint = { date: string; price: number; store: string };
type SitemapHit = { objectID: string } & Record<string, unknown>;

const MAX_STORE_PARTITIONS = 30;
const MAX_TYPE_PARTITIONS = 15;
const LARGE_PARTITION = 4000;
const BROWSE_CONCURRENCY = 8;

/** Only products with real history on 2+ UTC days, aggregated in the database instead of paging every observation. */
export async function readSitemapPriceHistories() {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error('Histórico de preços indisponível.');
  const db = blogPublicClient(url, key);
  const result = new Map<string, PricePoint[]>();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.rpc('sitemap_price_histories').range(offset, offset + 999);
    if (error) throw new Error('Não foi possível ler o histórico real de preços.');
    for (const row of data ?? []) result.set(row.object_id, Array.isArray(row.points) ? row.points as PricePoint[] : []);
    if ((data?.length ?? 0) < 1000) break;
  }
  return result;
}

const quoted = (value: string) => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** Disjoint facet filters plus one catch-all, so every record is browsed exactly once. */
export function facetPartitionFilters(attribute: string, values: string[], limit = MAX_STORE_PARTITIONS) {
  const named = values.slice(0, limit);
  return [...named.map(value => `${attribute}:${quoted(value)}`), named.map(value => `NOT ${attribute}:${quoted(value)}`).join(' AND ')];
}
export const storePartitionFilters = (stores: string[]) => facetPartitionFilters('store', stores);

const both = (a: string, b: string) => [a, b].filter(Boolean).map(part => `(${part})`).join(' AND ');
const byCount = (counts: Record<string, number> | undefined) => Object.entries(counts ?? {}).sort((a, b) => b[1] - a[1]).map(([value]) => value);

/** Browses the whole index in parallel store partitions; each hit is handed over and not retained. */
export async function browseSitemapProducts(onHit: (hit: SitemapHit) => void) {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const facets = await client.searchSingleIndex({
    indexName,
    searchParams: { query: '', hitsPerPage: 0, distinct: false, facets: ['store'], maxValuesPerFacet: 1000 },
  });
  const storeCounts = facets.facets?.['store'] ?? {};
  const stores = byCount(storeCounts);
  // Very large stores are split again by product type so one store cannot serialize the whole build.
  const queue = (await Promise.all(storePartitionFilters(stores).map(async (filter, index) => {
    const store = stores[index];
    if (store === undefined || (storeCounts[store] ?? 0) <= LARGE_PARTITION) return [filter];
    const types = await client.searchSingleIndex({
      indexName,
      searchParams: { query: '', hitsPerPage: 0, distinct: false, filters: filter, facets: ['productType'], maxValuesPerFacet: 1000 },
    });
    return facetPartitionFilters('productType', byCount(types.facets?.['productType']), MAX_TYPE_PARTITIONS).map(sub => both(filter, sub));
  }))).flat();
  const seen = new Set<string>();
  const worker = async () => {
    for (let filters = queue.shift(); filters !== undefined; filters = queue.shift()) {
      let cursor: string | undefined;
      do {
        const response = await client.browse<SitemapHit>({
          indexName,
          browseParams: { attributesToRetrieve: PRODUCT_SEO_ATTRIBUTES, hitsPerPage: 1000, ...(filters ? { filters } : {}), cursor },
        });
        for (const hit of response.hits) {
          if (seen.has(hit.objectID)) continue;
          seen.add(hit.objectID);
          onHit(hit);
        }
        cursor = response.cursor;
      } while (cursor);
    }
  };
  await Promise.all(Array.from({ length: BROWSE_CONCURRENCY }, worker));
  return seen.size;
}

const PRODUCT_LIST_CACHE_MS = 60 * 60 * 1000;
let productCache: { expires: number; list: import('./sitemap-product-list').SitemapProduct[] } | undefined;
let productBuilding: Promise<import('./sitemap-product-list').SitemapProduct[]> | undefined;

/** Indexable product URLs for the product sitemaps, rebuilt at most hourly per isolate; a failed rebuild keeps the last list. */
export async function readSitemapProductList() {
  if (productCache && productCache.expires > Date.now()) return productCache.list;
  productBuilding ??= (async () => {
    const { selectSitemapProducts } = await import('./sitemap-product-list');
    const hits: Array<{ objectID: string } & Record<string, unknown>> = [];
    await browseSitemapProducts(hit => { hits.push(hit); });
    const list = selectSitemapProducts(hits);
    productCache = { expires: Date.now() + PRODUCT_LIST_CACHE_MS, list };
    return list;
  })().catch(error => {
    if (productCache) { console.error('Product sitemap rebuild failed; serving previous list.', error); return productCache.list; }
    throw error;
  }).finally(() => { productBuilding = undefined; });
  return productBuilding;
}
