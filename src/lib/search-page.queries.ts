import { queryOptions } from '@tanstack/react-query';
import { categorySlug } from './category-pages';
import { selectCatalog, uniqueCatalog, DEALS_PAGE_SIZE, type CatalogSearch } from './catalog-pages';
import { searchPublicProducts } from './public-product-search';
import { fetchListing } from './listing-search.queries';
import { nearestCategory, relaxedQueries, significantWords } from './search-relaxation';

export const popularSearchProductsQuery = () => queryOptions({
  queryKey: ['search-popular-products'], staleTime: 300000,
  queryFn: async () => uniqueCatalog(selectCatalog((await searchPublicProducts({ limit: 8 })).hits, false)),
});

export const searchPageQuery = (search: CatalogSearch) => queryOptions({
  queryKey: ['paged-public-search', search], staleTime: 300000,
  queryFn: async () => {
    const run = (query: string, includeUnavailable = false) => fetchListing({ scope: { query, includeUnavailable }, search, pageSize: DEALS_PAGE_SIZE, sort: search.ordem === 'menor-preco' ? 'price_asc' : 'relevance' });
    const original = search.q ?? '';
    let result = await run(original, Boolean(original.trim()));
    let relaxedQuery: string | null = null;
    // Nothing found: retry without low-value words, then without the last words, until something appears.
    if (!result.total && original.trim()) {
      for (const candidate of relaxedQueries(original)) {
        const attempt = await run(candidate);
        if (attempt.total) { result = attempt; relaxedQuery = candidate; break; }
      }
    }
    // Still nothing: popular products of the department closest to the search (never random products).
    let fallbackCategory: { name: string; slug: string; products: ReturnType<typeof uniqueCatalog> } | null = null;
    if (!result.total && original.trim()) {
      const words = significantWords(original);
      const counts = await Promise.all(words.map(async word => (await searchPublicProducts({ query: word, limit: 0, facets: ['department'] })).facets?.['department']));
      const name = nearestCategory(counts);
      if (name) {
        const popular = await searchPublicProducts({ limit: 24, facetFilters: [[`department:${name}`]] });
        const products = uniqueCatalog(selectCatalog(popular.hits, false));
        if (products.length) fallbackCategory = { name, slug: categorySlug(name), products };
      }
    }
    return { ...result, paging: { total: result.total, limit: DEALS_PAGE_SIZE, offset: (result.page - 1) * DEALS_PAGE_SIZE }, relaxedQuery, fallbackCategory };
  },
});
