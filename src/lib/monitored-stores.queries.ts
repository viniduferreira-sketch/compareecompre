import { queryOptions } from '@tanstack/react-query';
import { publicSearchClient } from './algolia-public';
import { getPublicStores } from './partner-stores.functions';
import { listedStoreCounts, monitoredStores } from './monitored-stores';
import { listedFilter } from './listing-fields';
import { imageBlockedStores } from './image-blocked-stores';

const VISIBLE = 'price > 0 AND NOT status:"unavailable" AND NOT quality_status:"rejected" AND NOT site_hidden:true AND NOT price_review_status:"pending"';

/** `listedOnly` (Lojas monitoradas page) counts exactly what each store page lists: valid photo and the store's freshness rule. */
export const monitoredStoresQuery = (listedOnly = false) => queryOptions({
  queryKey: ['monitored-stores-directory', listedOnly], staleTime: 5 * 60 * 1000, gcTime: 15 * 60 * 1000,
  queryFn: async () => {
    const appId = import.meta.env['VITE_LOVABLE_CONNECTOR_ALGOLIA_APPLICATION_ID'];
    const key = import.meta.env['VITE_LOVABLE_CONNECTOR_ALGOLIA_PUBLIC_API_KEY'];
    if (!appId || !key) throw new Error('A contagem de produtos está indisponível.');
    const now = Date.now();
    const blocked = listedOnly ? await imageBlockedStores() : [];
    const filters = listedOnly ? [`${VISIBLE} AND ${listedFilter(true, now, blocked)}`, `${VISIBLE} AND ${listedFilter(false, now, blocked)}`] : [VISIBLE];
    const [identities, response] = await Promise.all([
      getPublicStores(),
      publicSearchClient(appId, key).searchForHits({ requests: filters.map(filter => ({
        indexName: 'produtos_mercado_livre', query: '', hitsPerPage: 0, distinct: 1, facetingAfterDistinct: true,
        facets: ['store'], maxValuesPerFacet: 1000, filters: filter,
      })) }),
    ]);
    const [first, second] = response.results;
    if (!first || (listedOnly && !second)) throw new Error('Não foi possível contar os produtos das lojas.');
    const facets = listedOnly ? listedStoreCounts(first.facets?.['store'] ?? {}, second?.facets?.['store'] ?? {}) : first.facets?.['store'] ?? {};
    return monitoredStores(identities, facets);
  },
});