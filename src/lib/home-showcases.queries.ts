import { queryOptions } from '@tanstack/react-query';
import { publicSearchClient, publicSearchKeys } from './algolia-public';
import { algoliaEnabled } from './search-provider';
import { publicShowcases } from './home-showcases.functions';
import { categoryBySlug } from './category-pages';
import { GAMES_EXCLUDED_TERMS, selectShowcase } from './home-showcases';
import { RELATED_VISIBILITY, type RelatedHit } from './related-products';
import { HOME_FRESHNESS_DAYS, selectVisibleOffers } from './offer-freshness';
import { getPublicStores } from './partner-stores.functions';
import { normalizeRailText } from './rail-products';

const ATTRIBUTES = ['objectID', 'title', 'grouped_title', 'imageUrl', 'store', 'merchant_name', 'loja', 'price', 'originalPrice', 'discountPercent', 'freeShipping', 'affiliateUrl', 'aw_deep_link', 'categoryName', 'category', 'source', 'status', 'last_synced_at', 'group_key', 'popularity_score', 'storeLogoUrl'];

export const homeShowcasesQuery = () => queryOptions({
  queryKey: ['home-showcases'], staleTime: 300000,
  queryFn: async () => {
    const [showcases, stores] = await Promise.all([publicShowcases(), getPublicStores()]);
    if (!showcases.length) return [];
    const { app, key } = publicSearchKeys();
    const client = publicSearchClient(app, key);
    const filtersFor = (showcase: (typeof showcases)[number]) => RELATED_VISIBILITY + (showcase.min_price !== null ? ` AND price >= ${showcase.min_price}` : '') + (showcase.max_price !== null ? ` AND price <= ${showcase.max_price}` : '');
    const categoriesFor = (showcase: (typeof showcases)[number]) => showcase.category_slug === 'all' ? [] : [`categoryName:${categoryBySlug(showcase.category_slug)?.name ?? ''}`];
    try {
      type Query = { showcase: (typeof showcases)[number]; query: string };
      let discoveryQueries: Query[] = [];
      let queries: Query[] = [];
      let results: Array<{ hits: RelatedHit[] }> = [];
      if (!algoliaEnabled()) {
        // The database returns the best candidates of every store in one reading per showcase term.
        queries = showcases.flatMap(showcase => (showcase.terms.length ? showcase.terms : ['']).map(query => ({ showcase, query })));
        results = (await client.searchForHits<RelatedHit>({ requests: queries.map(({ showcase, query }) => ({
          indexName: 'products', query, hitsPerPage: 400, perStore: 12, distinct: 1,
          facetFilters: categoriesFor(showcase), filters: filtersFor(showcase), typoTolerance: false,
          attributesToRetrieve: ATTRIBUTES,
        })) })).results.map((result, index) => ({ hits: result.hits.filter(hit => {
          const wanted = queries[index]?.showcase.stores ?? [];
          return !wanted.length || wanted.some(store => normalizeRailText(store) === normalizeRailText(hit.store ?? ''));
        }) }));
      } else {
        discoveryQueries = showcases.flatMap(showcase => (showcase.terms.length ? showcase.terms : ['']).map(query => ({ showcase, query })));
        const discovery = await client.searchForHits<RelatedHit>({ requests: discoveryQueries.map(({ showcase, query }) => ({
          indexName: 'produtos_mercado_livre', query, hitsPerPage: 0, facets: ['store'], maxValuesPerFacet: 1000,
          facetFilters: categoriesFor(showcase), filters: filtersFor(showcase), typoTolerance: false,
        })) });
        const storeQueries = discovery.results.flatMap((result, index) => {
          const current = discoveryQueries[index];
          if (!current) return [];
          const names = Object.keys(result.facets?.['store'] ?? {}).filter(name =>
            (name === 'Mercado Livre' || Object.hasOwn(stores, name)) &&
            (!current.showcase.stores.length || current.showcase.stores.some(store => normalizeRailText(store) === normalizeRailText(name))),
          );
          return names.map(store => ({ ...current, store }));
        });
        if (!storeQueries.length) return [];
        const chunks = Array.from({ length: Math.ceil(storeQueries.length / 40) }, (_, index) => storeQueries.slice(index * 40, index * 40 + 40));
        const responses = await Promise.all(chunks.map(chunk => client.searchForHits<RelatedHit>({ requests: chunk.map(({ showcase, query, store }) => ({
          indexName: 'produtos_mercado_livre', query, hitsPerPage: 60, distinct: 1,
          facetFilters: [`store:${store}`, ...categoriesFor(showcase)], filters: filtersFor(showcase), typoTolerance: false,
          attributesToRetrieve: ATTRIBUTES,
        })) })));
        results = responses.flatMap(response => response.results);
        queries = storeQueries;
      }
      return showcases.map(showcase => {
        const hits = results.flatMap((result, index) => queries[index]?.showcase.id === showcase.id ? selectVisibleOffers(result.hits, { requireVerifiedWithinDays: HOME_FRESHNESS_DAYS }) : []);
        const publicHits = hits.filter(hit => Object.hasOwn(stores, hit.store ?? hit.merchant_name ?? hit.loja ?? '') || hit.store === 'Mercado Livre');
        const exclude_terms = showcase.label === 'GAMES' ? GAMES_EXCLUDED_TERMS : [];
        return { ...showcase, hits: selectShowcase(publicHits, categoryBySlug(showcase.category_slug)?.name ?? '', { ...showcase, exclude_terms }) };
      }).filter(showcase => showcase.hits.length >= 4);
    } catch (error) { console.error('Vitrines indisponíveis', error); return []; }
  },
});
