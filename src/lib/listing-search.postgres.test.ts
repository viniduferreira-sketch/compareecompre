import { afterEach, expect, it, vi } from 'vitest';

const search = vi.fn();
vi.mock('./catalog-search', () => ({ catalogSearchForHits: (input: { requests: unknown[] }) => search(input) }));
vi.mock('./image-blocked-stores', () => ({ imageBlockedStores: async () => [] }));

afterEach(() => search.mockReset());

it('a category page without filters reads the catalogue once, with band counts on the same request', async () => {
  search.mockImplementation(async ({ requests }: { requests: unknown[] }) => ({ results: requests.map(() => ({ hits: [], nbHits: 12, facets: { brand: { Nike: 7 } }, counts: [1, 2, 3, 4, 5, 6, 7, 8, 9] })) }));
  const { fetchListing } = await import('./listing-search.queries');
  const { PRICE_SHORTCUTS, DISCOUNT_OPTIONS } = await import('./listing-search');
  const result = await fetchListing({ scope: { department: 'Moda' }, search: {}, pageSize: 24 });
  expect(search).toHaveBeenCalledOnce();
  const requests = search.mock.calls[0]![0].requests as Array<{ counts?: string[]; hitsPerPage: number }>;
  expect(requests).toHaveLength(1);
  expect(requests[0]!.counts).toHaveLength(PRICE_SHORTCUTS.length + DISCOUNT_OPTIONS.length);
  expect(result.total).toBe(12);
  expect(result.facets.prices.map(band => band.count)).toEqual([1, 2, 3, 4, 5].slice(0, PRICE_SHORTCUTS.length));
  expect(result.facets.discounts[0]!.count).toBe(PRICE_SHORTCUTS.length + 1);
  expect(result.facets.brands).toEqual([{ value: 'Nike', count: 7 }]);
});

it('a chosen price keeps its own band counts without the price filter', async () => {
  search.mockImplementation(async ({ requests }: { requests: unknown[] }) => ({ results: requests.map(() => ({ hits: [], nbHits: 3, facets: {}, counts: [9, 8, 7, 6, 5] })) }));
  const { fetchListing } = await import('./listing-search.queries');
  await fetchListing({ scope: { department: 'Moda' }, search: { preco_max: 100 }, pageSize: 24 });
  const requests = search.mock.calls[0]![0].requests as Array<{ counts?: string[]; filters: string }>;
  expect(requests).toHaveLength(2);
  expect(requests[0]!.filters).toContain('price <= 100');
  expect(requests[1]!.filters).not.toContain('price <= 100');
});
