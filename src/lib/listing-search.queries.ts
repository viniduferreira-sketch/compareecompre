import { queryOptions } from '@tanstack/react-query';
import { publicSearchClient, publicSearchKeys } from './algolia-public';
import { RELATED_VISIBILITY, SEARCH_VISIBILITY, relatedOffer, type RelatedHit } from './related-products';
import { listedFilter, PHOTO_FIRST } from './listing-fields';
import { imageBlockedStores } from './image-blocked-stores';
import { PUBLIC_PRODUCT_ATTRIBUTES, PUBLIC_PRODUCT_INDEX } from './public-product-search';
import { algoliaEnabled } from './search-provider';
import { categorySlug, PRODUCT_CATEGORIES, type CategorySearch } from './category-pages';
import { actualDiscount } from './catalog-pages';
import type { Offer } from './search-offers';
import { ATTRIBUTE_MIN_COVERAGE, attributeDef, attributeValueSlug, parseAttributeParam, sortAttributeValues, typeAttributeKeys, type AttributeKey } from './product-attributes';
import { departmentTypeValue } from './product-taxonomy';
import { getPriceDrops } from './price-drops.functions';
import { recentDropIdsQuery } from './price-drops.queries';
import { recentDropFilter } from './listing-price-range';
import { bannerDiscount, latestTimestamp, qualifyingStores, type StoreBannerCandidate } from './category-banners';
import {
  DISCOUNT_OPTIONS, PRICE_SHORTCUTS, facetCounts, hasTypePage, parseTypeParam, scopeFilter, selectionFilters, typeCounts, typeSlug,
  type DepartmentTaxonomy, type ListingFacets, type ListingSelection,
} from './listing-search';

export type ListingScope = { query?: string | undefined; department?: string | null | undefined; type?: string | null | undefined; baseFilters?: string | undefined; deals?: boolean | undefined; includeUnavailable?: boolean };
export type ListingSort = 'relevance' | 'price_asc' | 'price_desc';
export type ListingResult = { offers: Offer[]; hits: RelatedHit[]; total: number; facets: ListingFacets; selection: ListingSelection; page: number; pageSize: number };

type Facets = Record<string, Record<string, number>> | undefined;
type SearchRequest = Record<string, unknown> & { indexName: string };

function searchClient() {
  const { app, key } = publicSearchKeys();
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
const baseFilter = (scope: ListingScope, fresh: boolean, blocked: readonly string[] = []) => join([scope.includeUnavailable ? SEARCH_VISIBILITY : RELATED_VISIBILITY, listedFilter(fresh && !scope.includeUnavailable, Date.now(), blocked), scope.baseFilters, scopeFilter(scope.department, scope.type)]);

/**
 * One multi-query: the page of products plus, for every chosen filter, the counts without that filter
 * (so each option shows how many products it would leave), price shortcuts and discount thresholds.
 */
export async function fetchListing(input: { scope: ListingScope; search: CategorySearch; pageSize: number; sort?: ListingSort }, dropIds?: readonly string[]): Promise<ListingResult> {
  const { search, pageSize } = input;
  const recentDrop = search.queda === true;
  // Exact same validated source as the strips, applied before counts and pagination.
  const ids = recentDrop ? dropIds ?? (await getPriceDrops()).map(drop => drop.id) : [];
  const scope = recentDrop ? { ...input.scope, baseFilters: join([input.scope.baseFilters, recentDropFilter(ids)]) } : input.scope;
  const query = (scope.query ?? '').trim().slice(0, 120);
  const page = Math.max(1, search.pagina ?? 1);
  // Stores without image authorization stay listed with a placeholder, after products with photos.
  const blocked = await imageBlockedStores();
  let brand: string | undefined, store: string | undefined;
  if (search.marca || search.loja) {
    // URL slugs resolve to the real facet values, including accents and BR suffixes.
    const [facets] = await run([{ indexName: PUBLIC_PRODUCT_INDEX, query, hitsPerPage: 0, distinct: 1, facets: ['brand', 'store'], maxValuesPerFacet: 1000, filters: baseFilter(scope, false, blocked) }]);
    if (search.marca) brand = Object.keys(facets?.facets?.['brand'] ?? {}).find(v => matchesSlug(v, search.marca!)) ?? search.marca;
    if (search.loja) store = Object.keys(facets?.facets?.['store'] ?? {}).find(v => matchesSlug(v, search.loja!)) ?? search.loja;
  }
  const selection: ListingSelection = {
    types: scope.type ? [] : parseTypeParam(search.tipo, scope.department ?? null),
    brand, store, freeShipping: search.frete === 'true' || undefined,
    priceMin: search.preco_min, priceMax: search.preco_max, discount: search.desconto, recentDrop: recentDrop || undefined, attributes: {},
  };
  const parts = selectionFilters(selection);
  // Attribute filters exist only when exactly one type is in view (its page, or one type ticked).
  const single = scope.type && scope.department ? { department: scope.department, type: scope.type } : selection.types.length === 1 ? selection.types[0]! : null;
  const attributeKeys = single ? typeAttributeKeys(single.department, single.type) : [];
  const wanted = parseAttributeParam(search.atributos, attributeKeys);
  let attributeParts: Array<[AttributeKey, string[]]> = [];
  type Skip = 'types' | 'brand' | 'store' | 'freeShipping' | 'price' | 'discount' | AttributeKey | null;
  const request = (fresh: boolean, skip: Skip, extra: Record<string, unknown>, extraFilter = ''): SearchRequest => {
    const facetFilters = [...(skip !== 'types' ? parts.types : []), ...(skip !== 'brand' ? parts.brand : []), ...(skip !== 'store' ? parts.store : []), ...(skip !== 'freeShipping' ? parts.freeShipping : []),
      ...attributeParts.filter(([key]) => key !== skip).map(([key, values]) => values.map(value => `${key}:${value}`))];
    return {
      indexName: PUBLIC_PRODUCT_INDEX, query, distinct: 1, facetingAfterDistinct: true, removeWordsIfNoResults: 'none', maxValuesPerFacet: 1000, hitsPerPage: 0,
      filters: join([baseFilter(scope, fresh, blocked), skip !== 'price' ? parts.price : '', skip !== 'discount' ? parts.discount : '', extraFilter]),
      ...(facetFilters.length ? { facetFilters } : {}), ...extra,
    };
  };
  // Coverage base: the type's visible products (same scope and query, no visitor filters).
  const coverageRequest = (fresh: boolean): SearchRequest => ({
    indexName: PUBLIC_PRODUCT_INDEX, query, distinct: 1, facetingAfterDistinct: true, removeWordsIfNoResults: 'none', maxValuesPerFacet: 1000, hitsPerPage: 0,
    filters: baseFilter(scope, fresh, blocked), facets: [...attributeKeys, 'attr_present'],
    ...(single && !scope.type ? { facetFilters: [[`department_type:${departmentTypeValue(single.department, single.type)}`]] } : {}),
  });
  type Result = Awaited<ReturnType<typeof run>>[number];
  const grouped = !algoliaEnabled();
  const priceBands = PRICE_SHORTCUTS.map(band => join([band.min ? `price >= ${band.min}` : '', band.max ? `price <= ${band.max}` : '']));
  const discountBands = DISCOUNT_OPTIONS.map(value => `discountPercent >= ${value}`);
  const execute = async (fresh: boolean) => {
    let coverage: Result | null = null;
    attributeParts = [];
    if (attributeKeys.length && Object.keys(wanted).length) {
      // URL slugs resolve to the stored values before filtering.
      [coverage] = await run([coverageRequest(fresh)]) as [Result];
      const facetsAll = (coverage?.facets ?? {}) as Record<string, Record<string, number>>;
      for (const key of attributeKeys) {
        const slugs = wanted[key];
        if (!slugs?.length) continue;
        const values = Object.keys(facetsAll[key] ?? {}).filter(value => slugs.includes(attributeValueSlug(value)));
        if (values.length) attributeParts.push([key, values]);
      }
    }
    const disjunctive = (['types', 'brand', 'store', 'freeShipping'] as const).filter(id => parts[id].length);
    const attributeDisjunctive = attributeParts.map(([key]) => key);
    // The database answers several questions in one reading: when no price (or discount) is chosen, the band counts
    // ride on the main request, and with no filter chosen at all the main request also gives the attribute coverage.
    const priceOnMain = grouped && !parts.price, discountOnMain = grouped && !parts.discount;
    const coverageOnMain = grouped && attributeKeys.length > 0 && !coverage && !disjunctive.length && !attributeDisjunctive.length && priceOnMain && discountOnMain;
    const mainCounts = [...(priceOnMain ? priceBands : []), ...(discountOnMain ? discountBands : [])];
    const requests: SearchRequest[] = [
      request(fresh, null, { indexName: indexFor(input.sort), ...(blocked.length && (input.sort ?? 'relevance') === 'relevance' ? { optionalFilters: PHOTO_FIRST } : {}), page: page - 1, hitsPerPage: pageSize, facets: ['department_type', 'brand', 'store', 'freeShipping', ...attributeKeys, ...(coverageOnMain ? ['attr_present'] : [])], attributesToRetrieve: [...PUBLIC_PRODUCT_ATTRIBUTES, 'department', 'site_type'], ...(mainCounts.length ? { counts: mainCounts } : {}) }),
    ];
    const add = (...items: SearchRequest[]) => { const at = requests.length; requests.push(...items); return at; };
    const disjunctiveAt = add(...disjunctive.map(id => request(fresh, id, { facets: [id === 'types' ? 'department_type' : id] })));
    const priceAt = priceOnMain ? -1 : add(...(grouped ? [request(fresh, 'price', { counts: priceBands })] : priceBands.map(band => request(fresh, 'price', {}, band))));
    const discountAt = discountOnMain ? -1 : add(...(grouped ? [request(fresh, 'discount', { counts: discountBands })] : discountBands.map(band => request(fresh, 'discount', {}, band))));
    const attributeAt = add(...attributeDisjunctive.map(key => request(fresh, key, { facets: [key] })));
    const coverageAt = attributeKeys.length && !coverage && !coverageOnMain ? add(coverageRequest(fresh)) : -1;
    const results = await run(requests);
    const main = results[0]!;
    coverage ??= coverageOnMain ? main : coverageAt >= 0 ? results[coverageAt] ?? null : null;
    const facetsOf = (id: (typeof disjunctive)[number]): Facets => (results[disjunctiveAt + disjunctive.indexOf(id)] ?? main).facets as Facets;
    const pick = (id: (typeof disjunctive)[number]) => (disjunctive.includes(id) ? facetsOf(id) : main.facets as Facets);
    const priceCount = (index: number) => (priceOnMain ? main.counts?.[index] : grouped ? results[priceAt]?.counts?.[index] : results[priceAt + index]?.nbHits) ?? 0;
    const discountCount = (index: number) => (discountOnMain ? main.counts?.[(priceOnMain ? priceBands.length : 0) + index] : grouped ? results[discountAt]?.counts?.[index] : results[discountAt + index]?.nbHits) ?? 0;
    const facets: ListingFacets = {
      types: typeCounts(pick('types')?.['department_type']),
      brands: facetCounts(pick('brand')?.['brand']),
      stores: facetCounts(pick('store')?.['store']),
      freeShipping: pick('freeShipping')?.['freeShipping']?.['true'] ?? 0,
      prices: PRICE_SHORTCUTS.map((band, index) => ({ label: band.label, min: band.min, max: band.max, count: priceCount(index) })),
      discounts: DISCOUNT_OPTIONS.map((value, index) => ({ value, count: discountCount(index) })),
      attributes: attributeFacets(attributeKeys, coverage, key => {
        const index = attributeDisjunctive.indexOf(key);
        return ((index >= 0 ? results[attributeAt + index] : main)?.facets as Facets)?.[key];
      }, { numericSizes: single?.type === 'Tênis' }),
    };
    return { main, facets };
  };
  let { main, facets } = await execute(true);
  // When nothing in this selection was synchronized recently, show (and count) the older offers instead.
  if (!main.nbHits) ({ main, facets } = await execute(false));
  selection.attributes = Object.fromEntries(attributeParts);
  const hits = main.hits;
  const offers = hits.map(hit => relatedOffer(scope.deals ? { ...hit, discountPercent: Math.round(actualDiscount(hit)) } : hit));
  return { offers, hits, total: main.nbHits ?? 0, facets, selection, page, pageSize };
}

/**
 * Attribute filters shown for the type: a value must exist on at least ATTRIBUTE_MIN_COVERAGE of the type's
 * visible products and offer two or more options; options come in natural order with live counts.
 */
export const GENDER_VARIANTS_NOTE = 'Um produto com variantes para mais de um público aparece em cada um';
export function attributeFacets(keys: AttributeKey[], coverage: { nbHits?: number | undefined; facets?: unknown } | null | undefined, valuesFor: (key: AttributeKey) => Record<string, number> | undefined, settings: { numericSizes?: boolean } = {}): ListingFacets['attributes'] {
  const total = coverage?.nbHits ?? 0;
  const base = (coverage?.facets ?? {}) as Record<string, Record<string, number>>;
  if (!total) return [];
  return keys.flatMap(key => {
    // "Somente …" checkboxes: shown when some, but not all, of the type's products have the value written.
    const only = attributeDef(key).only;
    if (only) {
      const yes = base[key]?.['Sim'] ?? 0;
      return yes > 0 && yes < total ? [{ key, label: attributeDef(key).label, values: [{ value: 'Sim', count: valuesFor(key)?.['Sim'] ?? 0 }], only }] : [];
    }
    const present = base['attr_present']?.[key] ?? 0;
    const options = Object.keys(base[key] ?? {}).filter(value => value && value !== 'null');
    if (present / total < ATTRIBUTE_MIN_COVERAGE || options.length < 2) return [];
    const values = sortAttributeValues(key, facetCounts(valuesFor(key)));
    // Shoe sizes: numbers ascending, letter sizes (G, GG...) after them under "Outros".
    if (key === 'attr_tamanho' && settings.numericSizes) {
      const numeric = values.filter(v => /^\d/.test(v.value)).sort((a, b) => parseFloat(a.value.replace(',', '.')) - parseFloat(b.value.replace(',', '.')));
      const others = values.filter(v => !/^\d/.test(v.value));
      if (numeric.length) return [{ key, label: attributeDef(key).label, values: numeric, ...(others.length ? { others } : {}) }];
    }
    // A product whose variants serve several audiences counts in each one: the counts add up to more than the products.
    if (key === 'attr_genero') {
      const sum = Object.values(base[key] ?? {}).reduce((total, count) => total + count, 0);
      if (sum > total) return [{ key, label: attributeDef(key).label, values, note: GENDER_VARIANTS_NOTE }];
    }
    return [{ key, label: attributeDef(key).label, values }];
  });
}

export const listingQuery = (input: { scope: ListingScope; search: CategorySearch; pageSize: number; sort?: ListingSort }) => queryOptions({
  queryKey: ['listing', input], staleTime: 60_000, queryFn: async ({ client }) => fetchListing(input, input.search.queda === true ? await client.ensureQueryData(recentDropIdsQuery()) : undefined),
});

/** Products per department and per type (same listing rules); drives the menu, home links, type pages and sitemap. */
export async function fetchDepartmentTaxonomy(): Promise<DepartmentTaxonomy> {
  const blocked = await imageBlockedStores();
  const common = { indexName: PUBLIC_PRODUCT_INDEX, query: '', hitsPerPage: 0, distinct: 1, facetingAfterDistinct: true, maxValuesPerFacet: 1000 };
  // One reading of the listed catalogue gives every department total and every type count.
  const [all] = await run([{ ...common, facets: ['department', 'department_type'], filters: baseFilter({}, true, blocked) }]);
  const totals = all?.facets?.['department'] ?? {};
  // Departments with nothing synchronized recently show (and count) their older offers instead.
  const retry = PRODUCT_CATEGORIES.filter(c => !totals[c.name]).map(c => c.name);
  const retried = retry.length ? await run(retry.map(name => ({ ...common, facets: ['department_type'], filters: baseFilter({ department: name }, false, blocked) }))) : [];
  return PRODUCT_CATEGORIES.map(c => {
    const stale = retry.indexOf(c.name);
    const result = stale >= 0 ? retried[stale] : all;
    const types = typeCounts(result?.facets?.['department_type']).filter(t => t.department === c.name);
    return { department: c.name, slug: c.slug, total: stale >= 0 ? result?.nbHits ?? 0 : totals[c.name] ?? 0, types: types.map(t => ({ type: t.type, slug: typeSlug(t.type), count: t.count, page: hasTypePage(t.type, t.count) })) };
  });
}
export const departmentTaxonomyQuery = () => queryOptions({ queryKey: ['department-taxonomy'], staleTime: 5 * 60_000, queryFn: fetchDepartmentTaxonomy });

/** Real numbers for a type page introduction: product count, price range, brands and stores. */
export async function fetchTypeSummary(department: string, type: string) {
  const blocked = await imageBlockedStores();
  const read = (fresh: boolean) => {
    const common = { query: '', distinct: 1, facetingAfterDistinct: true, filters: baseFilter({ department, type }, fresh, blocked) };
    return run([
      { indexName: PUBLIC_PRODUCT_INDEX, ...common, hitsPerPage: 0, facets: ['brand', 'store'], maxValuesPerFacet: 1000 },
      { indexName: indexFor('price_asc'), ...common, hitsPerPage: 1, attributesToRetrieve: ['price'] },
      { indexName: indexFor('price_desc'), ...common, hitsPerPage: 1, attributesToRetrieve: ['price'] },
    ]);
  };
  let [facets, cheapest, priciest] = await read(true);
  // Same fallback as the list below it: with nothing synchronized recently, describe the older offers it shows.
  if (!facets?.nbHits) [facets, cheapest, priciest] = await read(false);
  return {
    total: facets?.nbHits ?? 0,
    brands: facetCounts(facets?.facets?.['brand']), stores: facetCounts(facets?.facets?.['store']),
    minPrice: cheapest?.hits[0]?.price ?? null, maxPrice: priciest?.hits[0]?.price ?? null,
  };
}
export const typeSummaryQuery = (department: string, type: string) => queryOptions({ queryKey: ['type-summary', department, type], staleTime: 5 * 60_000, queryFn: () => fetchTypeSummary(department, type) });

/** Category top banners: the same "store" facet the Loja filter shows, plus each qualifying store's strongest type and a real photo. */
export async function fetchCategoryStoreBanners(department: string): Promise<StoreBannerCandidate[]> {
  const common = { query: '', distinct: 1, facetingAfterDistinct: true, maxValuesPerFacet: 1000 };
  const [facets] = await run([{ indexName: PUBLIC_PRODUCT_INDEX, ...common, hitsPerPage: 0, facets: ['store'], filters: baseFilter({ department }, true) }]);
  const stores = qualifyingStores(facetCounts(facets?.facets?.['store']));
  if (!stores.length) return [];
  const quoted = (value: string) => `store:"${value.replace(/"/g, '\\"')}"`;
  const results = await run(stores.map(store => ({ indexName: PUBLIC_PRODUCT_INDEX, ...common, hitsPerPage: algoliaEnabled() ? 500 : 60, facets: ['department_type'], filters: join([baseFilter({ department }, true), quoted(store.value)]), attributesToRetrieve: ['imageUrl', 'title', 'price', 'originalPrice', 'last_synced_at'] })));
  const topTypes = stores.map((_, i) => typeCounts(results[i]?.facets?.['department_type']).filter(t => t.department === department).sort((a, b) => b.count - a.count)[0]?.type ?? null);
  // The photo comes from the store's strongest type, so the picture matches the banner title.
  const photos = await run(stores.map((store, i) => ({ indexName: PUBLIC_PRODUCT_INDEX, ...common, hitsPerPage: 6, filters: join([baseFilter({ department }, true), quoted(store.value), topTypes[i] ? `department_type:"${departmentTypeValue(department, topTypes[i]!).replace(/"/g, '\\"')}"` : undefined]), attributesToRetrieve: ['imageUrl', 'title'] })));
  return stores.map((store, i) => {
    const seen = new Set<string>();
    const picked = [...(photos[i]?.hits ?? []), ...(results[i]?.hits ?? [])].filter(hit => {
      const url = hit.imageUrl; if (!url?.startsWith('https://') || seen.has(url)) return false; seen.add(url); return true;
    }).slice(0, 3).map(hit => ({ url: hit.imageUrl!, alt: hit.title ?? '' }));
    const hits = results[i]?.hits ?? [];
    return { store: store.value, count: store.count, topType: topTypes[i] ?? null, photos: picked, maxDiscount: bannerDiscount(hits), latestSync: latestTimestamp(hits.map(h => h.last_synced_at)) };
  });
}
export const categoryStoreBannersQuery = (department: string) => queryOptions({ queryKey: ['category-store-banners', department], staleTime: 5 * 60_000, queryFn: () => fetchCategoryStoreBanners(department) });
