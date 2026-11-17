import { queryOptions } from '@tanstack/react-query';
import { publicSearchClient } from './algolia-public';
import { getPublicStores } from './partner-stores.functions';
import { selectVisibleOffers } from './offer-freshness';
import { RELATED_CONFIG, RELATED_VISIBILITY, selectRelated, alternativeProductType, typeSearchTerm, chooseCategoryBlock, type RelatedHit } from './related-products';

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
/** Only 50%-200% of the current price, varied brands, never repeating the alternatives; fewer than four are shown as they are. */
export const categoryRelatedQuery = (current: RelatedHit, exclude: string[], excludeGroups: string[]) => queryOptions({
  queryKey: ['related-category', 'type-v2', current.objectID, current.price, exclude, excludeGroups], staleTime: 300000,
  queryFn: async (): Promise<{ label: string; hits: RelatedHit[] }> => {
    const [lower, upper] = RELATED_CONFIG.categoryPriceRange;
    const min = current.price * lower, max = current.price * upper;
    const options = { limit: RELATED_CONFIG.categoryCount, min, max, exclude, excludeGroups, preferOtherBrands: true };
    const type = alternativeProductType(current, { singularPlurals: true });
    const pool = type ? merge(await candidates(current, min, max, type), await typeCandidates(type, min, max)) : [];
    const sameType = type ? selectRelated(pool, current, { ...options, sameType: true, singularPlurals: true }) : [];
    const category = sameType.length >= RELATED_CONFIG.categoryMinimum ? [] : selectRelated(await candidates(current, min, max), current, options);
    const block = chooseCategoryBlock(sameType, category);
    return { label: block.sameType && type ? type : current.categoryName ?? current.category ?? 'Produtos', hits: block.hits };
  },
});
