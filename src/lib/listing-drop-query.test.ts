import { afterEach, expect, it, vi } from 'vitest';
import { fetchListing } from './listing-search.queries';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it('intersects department, type, price and real drop IDs in the paginated category search', async () => {
  vi.stubEnv('VITE_SEARCH_PROVIDER', 'algolia'); vi.stubEnv('VITE_LOVABLE_CONNECTOR_ALGOLIA_APPLICATION_ID', 'test');
  vi.stubEnv('VITE_LOVABLE_CONNECTOR_ALGOLIA_PUBLIC_API_KEY', 'public');
  const requests: Array<Record<string, unknown>> = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: unknown, init: { body: string }) => {
    const input = JSON.parse(init.body) as { requests: Array<Record<string, unknown>> };
    requests.push(...input.requests);
    return new Response(JSON.stringify({ results: input.requests.map(() => ({ hits: [], nbHits: 2, facets: {} })) }));
  }));
  const result = await fetchListing({ scope: { department: 'Moda' }, search: { tipo: 'tenis', preco_min: 150, preco_max: 600, queda: true, pagina: 2 }, pageSize: 40 }, ['awin-nike-drop', 'awin-adidas-drop']);
  expect(requests[0]).toMatchObject({ page: 1, hitsPerPage: 40, facetFilters: [['department_type:Moda > Tênis']] });
  expect(requests[0]?.['filters']).toContain('department:"Moda"');
  expect(requests[0]?.['filters']).toContain('(objectID:"awin-nike-drop" OR objectID:"awin-adidas-drop")');
  expect(requests[0]?.['filters']).toContain('price >= 150 AND price <= 600');
  expect(requests.every(request => String(request['filters']).includes('objectID:"awin-nike-drop"'))).toBe(true);
  expect(result.selection.recentDrop).toBe(true);
});