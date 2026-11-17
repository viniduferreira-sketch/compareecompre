import { queryOptions } from '@tanstack/react-query';
import { publicSearchClient } from './algolia-public';
import { RELATED_VISIBILITY, relatedOffer, type RelatedHit } from './related-products';
import { listedFilter } from './listing-fields';
import { PUBLIC_PRODUCT_ATTRIBUTES, PUBLIC_PRODUCT_INDEX } from './public-product-search';
import { categorySlug, PRODUCT_CATEGORIES, type CategorySearch } from './category-pages';
import { actualDiscount } from './catalog-pages';
import type { Offer } from './search-offers';
import {
  DISCOUNT_OPTIONS, PRICE_SHORTCUTS, facetCounts, hasTypePage, parseTypeParam, scopeFilter, selectionFilters, typeCounts, typeSlug,
  type DepartmentTaxonomy, type ListingFacets, type ListingSelection,
} from './listing-search';

export type ListingScope = { query?: string | undefined; department?: string | null | undefined; type?: string | null | undefined; baseFilters?: string | undefined; deals?: boolean | undefined };
export type ListingSort = 'relevance' | 'price_asc' | 'price_desc';
export type ListingResult = { offers: Offer[]; hits: RelatedHit[]; total: number; facets: ListingFacets; selection: ListingSelection; page: number; pageSize: number };

type Facets = Record<string, Record<string, number>> | undefined;
type SearchRequest = Record<string, unknown> & { indexName: string };

function searchClient() {
  const app = import.meta.env['VITE_LOVABLE_CONNECTOR_ALGOLIA_APPLICATION_ID'];
  const key = import.meta.env['VITE_LOVABLE_CONNECTOR_ALGOLIA_PUBLIC_API_KEY'];
  if (!app || !key) throw new Error('A busca não está configurada.');
  return publicSearchClient(app, key);
}
async function run(requests: SearchRequest[]) {
  const { results } = await searchClient().searchForHits<RelatedHit>({ requests });
  if (results.length !== requests.length) throw new Error('Não foi possível carregar os produtos.');
  return results;
}
const matchesSlug = (value: string, slug: string) => categorySlug(value) === categorySlug(slug) || categorySlug(value).replace(/-br$/, '') === categorySlug(slug);
const join = (parts: Array<string | undefined>) => parts.filter(Boolean).join(' AND ');
const indexFor = (sort: ListingSort = 'relevance') => PUBLIC_PRODUCT_INDEX + (sort === 'price_asc' ? '_price_asc' : sort === 'price_desc' ? '_price_desc' : '');

/** Visibility plus the listing rules (valid photo, 48-hour freshness), so counts equal what the list shows. */
const baseFilter = (scope: ListingScope, fresh: boolean) => join([RELATED_VISIBILITY, listedFilter(fresh), scope.baseFilters, scopeFilter(scope.department, scope.type)]);

/**
 * One multi-query: the page of products plus, for every chosen filter, the counts without that filter
 * (so each option shows how many products it would leave), price shortcuts and discount thresholds.
 */
export async function fetchListing(input: { scope: ListingScope; search: CategorySearch; pageSize: number; sort?: ListingSort }): Promise<ListingResult> {
  const { scope, search, pageSize } = input;
  const query = (scope.query ?? '').trim().slice(0, 120);
  const page = Math.max(1, search.pagina ?? 1);
  let brand: string | undefined, store: string | undefined;
  if (search.marca || search.loja) {
    // URL slugs resolve to the real facet values, including accents and BR suffixes.
    const [facets] = await run([{ indexName: PUBLIC_PRODUCT_INDEX, query, hitsPerPage: 0, distinct: 1, facets: ['brand', 'store'], maxValuesPerFacet: 1000, filters: baseFilter(scope, false) }]);
    if (search.marca) brand = Object.keys(facets?.facets?.['brand'] ?? {}).find(v => matchesSlug(v, search.marca!)) ?? search.marca;
    if (search.loja) store = Object.keys(facets?.facets?.['store'] ?? {}).find(v => matchesSlug(v, search.loja!)) ?? search.loja;
  }
  const selection: ListingSelection = {
    types: scope.type ? [] : parseTypeParam(search.tipo, scope.department ?? null),
    brand, store, freeShipping: search.frete === 'true' || undefined,
    priceMin: search.preco_min, priceMax: search.preco_max, discount: search.desconto,
  };
  const parts = selectionFilters(selection);
  type Skip = 'types' | 'brand' | 'store' | 'freeShipping' | 'price' | 'discount' | null;
  const request = (fresh: boolean, skip: Skip, extra: Record<string, unknown>, extraFilter = ''): SearchRequest => {
    const facetFilters = [...(skip !== 'types' ? parts.types : []), ...(skip !== 'brand' ? parts.brand : []), ...(skip !== 'store' ? parts.store : []), ...(skip !== 'freeShipping' ? parts.freeShipping : [])];
    return {
      indexName: PUBLIC_PRODUCT_INDEX, query, distinct: 1, facetingAfterDistinct: true, removeWordsIfNoResults: 'none', maxValuesPerFacet: 1000, hitsPerPage: 0,
      filters: join([baseFilter(scope, fresh), skip !== 'price' ? parts.price : '', skip !== 'discount' ? parts.discount : '', extraFilter]),
      ...(facetFilters.length ? { facetFilters } : {}), ...extra,
    };
  };
  const execute = async (fresh: boolean) => {
    const disjunctive = (['types', 'brand', 'store', 'freeShipping'] as const).filter(id => parts[id].length);
    const requests: SearchRequest[] = [
      request(fresh, null, { indexName: indexFor(input.sort), page: page - 1, hitsPerPage: pageSize, facets: ['department_type', 'brand', 'store', 'freeShipping'], attributesToRetrieve: [...PUBLIC_PRODUCT_ATTRIBUTES, 'department', 'site_type'] }),
      ...disjunctive.map(id => request(fresh, id, { facets: [id === 'types' ? 'department_type' : id] })),
      ...PRICE_SHORTCUTS.map(band => request(fresh, 'price', {}, join([band.min ? `price >= ${band.min}` : '', band.max ? `price <= ${band.max}` : '']))),
      ...DISCOUNT_OPTIONS.map(value => request(fresh, 'discount', {}, `discountPercent >= ${value}`)),
    ];
    const results = await run(requests);
    const main = results[0]!;
    const facetsOf = (id: (typeof disjunctive)[number]): Facets => (results[1 + disjunctive.indexOf(id)] ?? main).facets as Facets;
    const pick = (id: (typeof disjunctive)[number]) => (disjunctive.includes(id) ? facetsOf(id) : main.facets as Facets);
    const offset = 1 + disjunctive.length;
    const facets: ListingFacets = {
      types: typeCounts(pick('types')?.['department_type']),
      brands: facetCounts(pick('brand')?.['brand']),
      stores: facetCounts(pick('store')?.['store']),
      freeShipping: pick('freeShipping')?.['freeShipping']?.['true'] ?? 0,
      prices: PRICE_SHORTCUTS.map((band, i) => ({ label: band.label, min: band.min, max: band.max, count: results[offset + i]?.nbHits ?? 0 })),
      discounts: DISCOUNT_OPTIONS.map((value, i) => ({ value, count: results[offset + PRICE_SHORTCUTS.length + i]?.nbHits ?? 0 })),
    };
    return { main, facets };
  };
  let { main, facets } = await execute(true);
  // When nothing in this selection was synchronized recently, show (and count) the older offers instead.
  if (!main.nbHits) ({ main, facets } = await execute(false));
  const hits = main.hits;
  const offers = hits.map(hit => relatedOffer(scope.deals ? { ...hit, discountPercent: Math.round(actualDiscount(hit)) } : hit));
  return { offers, hits, total: main.nbHits ?? 0, facets, selection, page, pageSize };
}

export const listingQuery = (input: { scope: ListingScope; search: CategorySearch; pageSize: number; sort?: ListingSort }) => queryOptions({
  queryKey: ['listing', input], staleTime: 60_000, queryFn: () => fetchListing(input),
});

/** Products per department and per type (same listing rules); drives the menu, home links, type pages and sitemap. */
export async function fetchDepartmentTaxonomy(): Promise<DepartmentTaxonomy> {
  const request = (department: string, fresh: boolean): SearchRequest => ({ indexName: PUBLIC_PRODUCT_INDEX, query: '', hitsPerPage: 0, distinct: 1, facetingAfterDistinct: true, facets: ['department_type'], maxValuesPerFacet: 1000, filters: baseFilter({ department }, fresh) });
  const results = await run(PRODUCT_CATEGORIES.map(c => request(c.name, true)));
  const stale: Array<string | null> = PRODUCT_CATEGORIES.map((c, i) => results[i]?.nbHits ? null : c.name);
  const retry = stale.filter((name): name is string => name !== null);
  const retried = retry.length ? await run(retry.map(name => request(name, false))) : [];
  return PRODUCT_CATEGORIES.map((c, i) => {
    const result = stale[i] ? retried[retry.indexOf(c.name)] : results[i];
    const types = typeCounts(result?.facets?.['department_type']).filter(t => t.department === c.name);
    return { department: c.name, slug: c.slug, total: result?.nbHits ?? 0, types: types.map(t => ({ type: t.type, slug: typeSlug(t.type), count: t.count, page: hasTypePage(t.type, t.count) })) };
  });
}
export const departmentTaxonomyQuery = () => queryOptions({ queryKey: ['department-taxonomy'], staleTime: 5 * 60_000, queryFn: fetchDepartmentTaxonomy });

/** Real numbers for a type page introduction: product count, price range, brands and stores. */
export async function fetchTypeSummary(department: string, type: string) {
  const filters = baseFilter({ department, type }, true);
  const common = { query: '', distinct: 1, facetingAfterDistinct: true, filters };
  const [facets, cheapest, priciest] = await run([
    { indexName: PUBLIC_PRODUCT_INDEX, ...common, hitsPerPage: 0, facets: ['brand', 'store'], maxValuesPerFacet: 1000 },
    { indexName: indexFor('price_asc'), ...common, hitsPerPage: 1, attributesToRetrieve: ['price'] },
    { indexName: indexFor('price_desc'), ...common, hitsPerPage: 1, attributesToRetrieve: ['price'] },
  ]);
  return {
    total: facets?.nbHits ?? 0,
    brands: facetCounts(facets?.facets?.['brand']), stores: facetCounts(facets?.facets?.['store']),
    minPrice: cheapest?.hits[0]?.price ?? null, maxPrice: priciest?.hits[0]?.price ?? null,
  };
}
export const typeSummaryQuery = (department: string, type: string) => queryOptions({ queryKey: ['type-summary', department, type], staleTime: 5 * 60_000, queryFn: () => fetchTypeSummary(department, type) });
