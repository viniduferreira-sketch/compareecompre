import { queryOptions } from '@tanstack/react-query';
import { categorySlug } from './category-pages';
import { selectCatalog, uniqueCatalog, DEALS_PAGE_SIZE, type CatalogSearch } from './catalog-pages';
import { relatedOffer } from './related-products';
import { searchPublicProducts } from './public-product-search';
import { nearestCategory, relaxedQueries, significantWords } from './search-relaxation';

export const popularSearchProductsQuery = () => queryOptions({
  queryKey: ['search-popular-products'], staleTime: 300000,
  queryFn: async () => uniqueCatalog(selectCatalog((await searchPublicProducts({ limit: 8 })).hits, false)),
});

export const searchPageQuery = (search: CatalogSearch) => queryOptions({
  queryKey: ['paged-public-search', search], staleTime: 300000,
  queryFn: async () => {
    const page = (search.pagina ?? 1) - 1;
    const run = async (query: string) => {
      const base = { query, priceOrder: search.ordem === 'menor-preco', facets: ['store', 'brand'] };
      const facetFilters: string[][] = [];
      // URL slugs resolve to the real facet values, including accents and BR suffixes.
      if (search.loja || search.marca) {
        const facets = (await searchPublicProducts({ ...base, limit: 0 })).facets;
        for (const [id, slug] of [['store', search.loja], ['brand', search.marca]] as const) {
          if (!slug) continue;
          const values = Object.keys(facets?.[id] ?? {}).filter(value => categorySlug(value) === slug || categorySlug(value).replace(/-br$/, '') === slug);
          facetFilters.push((values.length ? values : [slug]).map(value => `${id}:${value}`));
        }
      }
      if (search.frete) facetFilters.push([`freeShipping:${search.frete}`]);
      return searchPublicProducts({ ...base, page, limit: DEALS_PAGE_SIZE, facetFilters });
    };
    const original = search.q ?? '';
    let result = await run(original);
    let relaxedQuery: string | null = null;
    // Nothing found: retry without low-value words, then without the last words, until something appears.
    if (!result.nbHits && original.trim()) {
      for (const candidate of relaxedQueries(original)) {
        const attempt = await run(candidate);
        if (attempt.nbHits) { result = attempt; relaxedQuery = candidate; break; }
      }
    }
    // Still nothing: popular products of the category closest to the search (never random products).
    let fallbackCategory: { name: string; slug: string; products: ReturnType<typeof uniqueCatalog> } | null = null;
    if (!result.nbHits && original.trim()) {
      const words = significantWords(original);
      const counts = await Promise.all(words.map(async word => (await searchPublicProducts({ query: word, limit: 0, facets: ['categoryName'] })).facets?.['categoryName']));
      const name = nearestCategory(counts);
      if (name) {
        const popular = await searchPublicProducts({ limit: 24, facetFilters: [[`categoryName:${name}`]] });
        const products = uniqueCatalog(selectCatalog(popular.hits, false));
        if (products.length) fallbackCategory = { name, slug: categorySlug(name), products };
      }
    }
    return {
      offers: uniqueCatalog(selectCatalog(result.hits, false)).map(relatedOffer),
      availableFilters: (['store', 'brand'] as const).map(id => ({
        id, name: id === 'store' ? 'Loja' : 'Marca',
        values: Object.entries(result.facets?.[id] ?? {}).sort((a, b) => b[1] - a[1]).map(([value, results]) => ({ id: value, name: value, results })),
      })),
      paging: { total: result.nbHits ?? 0, limit: DEALS_PAGE_SIZE, offset: page * DEALS_PAGE_SIZE },
      relaxedQuery,
      fallbackCategory,
    };
  },
});
