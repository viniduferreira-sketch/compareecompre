import { afterEach, expect, it, vi } from 'vitest';
import { parseFacetFilters, parseFilters, toCatalogRequest, toCatalogResponse } from './catalog-filter';
import { RELATED_VISIBILITY } from './related-products';
import { searchProvider } from './search-provider';
import { publicSearchClient } from './algolia-public';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it('translates the visibility filter, keeping negations and numeric comparisons', () => {
  expect(parseFilters(RELATED_VISIBILITY)).toEqual({ and: [
    { f: 'price', op: '>', v: '0' },
    { not: { f: 'quality_status', v: 'rejected' } },
    { not: { f: 'site_hidden', v: 'true' } },
    { not: { f: 'price_review_status', v: 'pending' } },
    { not: { f: 'status', v: 'unavailable' } },
  ] });
});

it('keeps groups, quoted values with spaces and escaped quotes', () => {
  expect(parseFilters('(NOT image_missing:true OR store:"Tok & Stok BR" OR store:"A \\"B\\"") AND last_synced_ts >= 1700000000')).toEqual({ and: [
    { or: [{ not: { f: 'image_missing', v: 'true' } }, { f: 'store', v: 'Tok & Stok BR' }, { f: 'store', v: 'A "B"' }] },
    { f: 'last_synced_ts', op: '>=', v: '1700000000' },
  ] });
  expect(parseFilters(`objectID:${JSON.stringify('awin-1-2')} OR objectID:"MLB3"`)).toEqual({ or: [{ f: 'objectID', v: 'awin-1-2' }, { f: 'objectID', v: 'MLB3' }] });
  expect(parseFilters('')).toBeUndefined();
  expect(() => parseFilters('price >')).toThrow();
});

it('combines facet filters: AND between groups, OR inside a group, values keep colons', () => {
  expect(parseFacetFilters([['store:Nike', 'store:Adidas'], 'freeShipping:true', ['department_type:Casa > Pets']])).toEqual({ and: [
    { or: [{ f: 'store', v: 'Nike' }, { f: 'store', v: 'Adidas' }] },
    { f: 'freeShipping', v: 'true' },
    { f: 'department_type', v: 'Casa > Pets' },
  ] });
  expect(parseFacetFilters(['attr_voltagem:220V: bivolt'])).toEqual({ f: 'attr_voltagem', v: '220V: bivolt' });
});

it('reads ordering from the index suffix and groups variants unless a request turns it off', () => {
  const request = toCatalogRequest({ indexName: 'x_price_desc', query: ' air fryer ', page: 2, hitsPerPage: 24, distinct: 1, filters: 'price > 0', facetFilters: [['brand:Mondial']], optionalFilters: ['image_missing:false'], facets: ['store'], maxValuesPerFacet: 1000, attributesToRetrieve: ['title'] });
  expect(request).toEqual({ q: 'air fryer', where: { and: [{ f: 'price', op: '>', v: '0' }, { f: 'brand', v: 'Mondial' }] }, boost: { f: 'image_missing', v: 'false' }, order: 'price_desc', page: 2, limit: 24, distinct: true, facets: ['store'], maxValues: 1000, attrs: ['objectID', 'title'] });
  expect(toCatalogRequest({ indexName: 'x', distinct: false, hitsPerPage: 5000 })).toMatchObject({ order: 'relevance', distinct: false, limit: 1000 });
});

it('answers in the shape the listings read', () => {
  expect(toCatalogResponse({ hits: [{ objectID: 'a' }], nbHits: 49, page: 1, hitsPerPage: 24, facets: { store: { Nike: 3 } } })).toEqual({ hits: [{ objectID: 'a' }], nbHits: 49, page: 1, hitsPerPage: 24, nbPages: 3, facets: { store: { Nike: 3 } } });
  expect(toCatalogResponse(null)).toMatchObject({ hits: [], nbHits: 0 });
});

it('uses the database by default and never calls Algolia, even with the old keys present', async () => {
  expect(searchProvider()).toBe('postgres');
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  vi.doMock('./catalog-search', () => ({ catalogSearchForHits: vi.fn().mockResolvedValue({ results: [{ hits: [], nbHits: 0 }] }) }));
  vi.resetModules();
  const { publicSearchClient: client } = await import('./algolia-public');
  const result = await client('old-app', 'old-key').searchForHits({ requests: [{ indexName: 'x', query: 'tv' }] });
  expect(result.results[0]?.nbHits).toBe(0);
  expect(fetch).not.toHaveBeenCalled();
  expect(publicSearchClient).toBeTypeOf('function');
  vi.doUnmock('./catalog-search');
});
