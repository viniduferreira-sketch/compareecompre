import { afterEach, expect, it, vi } from 'vitest';
import { searchPublicProducts } from './public-product-search';
import { searchPageQuery } from './search-page.queries';
import { fetchListing } from './listing-search.queries';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
function setup(results: unknown[]) {
  vi.stubEnv('VITE_SEARCH_PROVIDER', 'algolia'); vi.stubEnv('VITE_LOVABLE_CONNECTOR_ALGOLIA_APPLICATION_ID', 'test-app');
  vi.stubEnv('VITE_LOVABLE_CONNECTOR_ALGOLIA_PUBLIC_API_KEY', 'search-only');
  const fetch = vi.fn().mockImplementation(async (_url: string, init: { body: string }) => {
    const count = JSON.parse(init.body).requests.length;
    return new Response(JSON.stringify({ results: Array.from({ length: count }, (_, i) => results[i] ?? results[0]) }), { status: 200 });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
it('loads only the requested search page, not all matching records', async () => {
  const fetch = setup([{ hits: [], nbHits: 50000, facets: {} }]);
  const options = searchPageQuery({ q: 'air fryer', pagina: 2 });
  const result = await options.queryFn?.({} as never);
  expect(result?.paging).toEqual({ total: 50000, limit: 24, offset: 24 });
  expect(fetch).toHaveBeenCalledOnce();
  const request = JSON.parse(fetch.mock.calls[0]?.[1].body).requests[0];
  expect(request).toMatchObject({ query: 'air fryer', page: 1, hitsPerPage: 24, distinct: 1 });
});
it('limits blog candidates to 100 and preserves its exact price and category filters', async () => {
  const fetch = setup([{ hits: [], nbHits: 10000 }]);
  await searchPublicProducts({ query: 'monitor 27', limit: 1000, filters: 'price >= 700', facetFilters: [['categoryName:Eletrônicos']] });
  const request = JSON.parse(fetch.mock.calls[0]?.[1].body).requests[0];
  expect(request.hitsPerPage).toBe(100);
  expect(request.filters).toContain('price >= 700');
  expect(request.facetFilters).toEqual([['categoryName:Eletrônicos']]);
  expect(request.removeWordsIfNoResults).toBe('none');
  expect(fetch).toHaveBeenCalledOnce();
});
it('uses the existing price replica without changing ranking settings', async () => {
  const fetch = setup([{ hits: [], nbHits: 0 }]);
  await searchPublicProducts({ query: 'camera', priceOrder: true });
  expect(JSON.parse(fetch.mock.calls[0]?.[1].body).requests[0].indexName).toBe('produtos_mercado_livre_price_asc');
});
it('excludes unavailable products from automatic public selections', async () => {
  const fetch = setup([{ hits: [{ objectID: 'unavailable', status: 'unavailable' }, { objectID: 'active', status: 'active' }], nbHits: 2 }]);
  const result = await searchPublicProducts({ limit: 8 });
  expect(JSON.parse(fetch.mock.calls[0]?.[1].body).requests[0].filters).toContain('NOT status:"unavailable"');
  expect(result.hits.map(hit => hit.objectID)).toEqual(['active']);
});
it('keeps unavailable products in deliberate internal search but not its automatic fallback', async () => {
  const fetch = setup([{ hits: [{ objectID: 'MLB15807987', title: 'Smartphone teste', price: 100, status: 'unavailable' }], nbHits: 1, facets: {} }]);
  const result = await searchPageQuery({ q: 'Smartphone teste' }).queryFn?.({} as never);
  expect(result?.hits.map(hit => hit.objectID)).toEqual(['MLB15807987']);
  expect(JSON.parse(fetch.mock.calls[0]?.[1].body).requests[0].filters).not.toContain('NOT status:"unavailable"');
});
it('keeps unavailable products excluded from category grids and empty-search highlights', async () => {
  const fetch = setup([{ hits: [], nbHits: 0, facets: {} }]);
  await fetchListing({ scope: { department: 'Eletrônicos', type: 'Televisores' }, search: {}, pageSize: 24 });
  await searchPageQuery({}).queryFn?.({} as never);
  for (const call of fetch.mock.calls) {
    const requests = JSON.parse(call[1].body).requests as Array<{ filters: string }>;
    expect(requests.every(request => request.filters.includes('NOT status:"unavailable"'))).toBe(true);
  }
});