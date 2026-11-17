import { queryOptions } from '@tanstack/react-query';
import { publicSearchClient } from './algolia-public';
import { getPublicStores } from './partner-stores.functions';
import { selectVisibleOffers } from './offer-freshness';
import { RELATED_CONFIG, RELATED_VISIBILITY, selectRelated, alternativeProductType, typeSearchTerm, type RelatedHit } from './related-products';

const indexName = 'produtos_mercado_livre';
function config() {
  const appId = import.meta.env['VITE_LOVABLE_CONNECTOR_ALGOLIA_APPLICATION_ID'];
  const key = import.meta.env['VITE_LOVABLE_CONNECTOR_ALGOLIA_PUBLIC_API_KEY'];
  if (!appId || !key) throw new Error('Produtos relacionados indisponíveis.');
  return { appId, key, client: publicSearchClient(appId, key) };
}
export const relatedCurrentQuery = (id: string) => queryOptions({
  queryKey: ['related-current', id], staleTime: 300000,
  queryFn: async (): Promise<RelatedHit> => {
    const { appId, key } = config();
    const response = await fetch(`https://${appId}-dsn.algolia.net/1/indexes/${indexName}/${encodeURIComponent(id)}`, { headers: { 'X-Algolia-Application-Id': appId, 'X-Algolia-API-Key': key } });
    if (!response.ok) throw new Error('Produto relacionado indisponível.');
    return response.json();
  },
});

export async function candidates(current: RelatedHit, min = 0, max = Infinity, query = '') {
  const category = current.categoryName ?? current.category;
  if (!category) return [];
  const { client } = config();
  const [stores, response] = await Promise.all([getPublicStores(), client.searchForHits<RelatedHit>({ requests: [{
    indexName, query, hitsPerPage: 200, distinct: 1,
    facetFilters: [`${current.categoryName ? 'categoryName' : 'category'}:${category}`],
    filters: `${RELATED_VISIBILITY} AND price >= ${min}${Number.isFinite(max) ? ` AND price <= ${max}` : ''}`,
  }] })]);
  return selectVisibleOffers((response.results[0]?.hits ?? []).filter(hit => Object.hasOwn(stores, hit.store ?? hit.merchant_name ?? hit.loja ?? '')));
}
/** Same-type candidates from any store and site category, found by the type's title words. */
export async function typeCandidates(type: string, min = 0, max = Infinity) {
  const { client } = config();
  const [stores, response] = await Promise.all([getPublicStores(), client.searchForHits<RelatedHit>({ requests: [{
    indexName, query: typeSearchTerm(type), hitsPerPage: 300, distinct: 1,
    filters: `${RELATED_VISIBILITY} AND price >= ${min}${Number.isFinite(max) ? ` AND price <= ${max}` : ''}`,
  }] })]);
  return selectVisibleOffers((response.results[0]?.hits ?? []).filter(hit => Object.hasOwn(stores, hit.store ?? hit.merchant_name ?? hit.loja ?? '')));
}
const merge = (...lists: RelatedHit[][]) => [...new Map(lists.flat().map(hit => [hit.objectID, hit])).values()];

export const alternativesQuery = (current: RelatedHit) => queryOptions({
  queryKey: ['related-alternatives', 'same-type-v4', current.objectID, current.price], staleTime: 300000,
  queryFn: async () => {
    const type = alternativeProductType(current);
    if (!type) return [];
    // Only 60%-150% of the current price; fewer than four alternatives are shown as they are.
    const [lower, upper] = RELATED_CONFIG.alternativePriceRange;
    const min = current.price * lower, max = current.price * upper;
    const pool = merge(await candidates(current, min, max, type), await typeCandidates(type, min, max));
    return selectRelated(pool, current, { limit: RELATED_CONFIG.alternativeCount, min, max, sameType: true, preferOtherBrands: true, preferSimilarScreen: true });
  },
});
/** Same-type products when there are at least four; otherwise the site-category block (shown only when full). */
export const categoryRelatedQuery = (current: RelatedHit, exclude: string[], excludeGroups: string[]) => queryOptions({
  queryKey: ['related-category', 'type-v1', current.objectID, exclude, excludeGroups], staleTime: 300000,
  queryFn: async (): Promise<{ label: string; hits: RelatedHit[] }> => {
    const type = alternativeProductType(current);
    if (type) {
      const sameType = selectRelated(merge(await candidates(current, 0, Infinity, type), await typeCandidates(type)), current, { limit: RELATED_CONFIG.categoryCount, exclude, excludeGroups, sameType: true });
      if (sameType.length >= 4) return { label: type, hits: sameType };
    }
    const selected = selectRelated(await candidates(current), current, { limit: RELATED_CONFIG.categoryCount, exclude, excludeGroups });
    return { label: current.categoryName ?? current.category ?? 'Produtos', hits: selected.length === RELATED_CONFIG.categoryCount ? selected : [] };
  },
});
