import { describe, expect, it } from 'vitest';
import { facetPartitionFilters, storePartitionFilters } from './sitemap-products.server';

describe('storePartitionFilters', () => {
  it('adds a catch-all that excludes every named store', () => {
    expect(storePartitionFilters(['KaBuM', 'Nike BR'])).toEqual([
      'store:"KaBuM"', 'store:"Nike BR"', 'NOT store:"KaBuM" AND NOT store:"Nike BR"',
    ]);
  });
  it('browses everything in one pass when there are no stores', () => {
    expect(storePartitionFilters([])).toEqual(['']);
  });
  it('escapes quotes in store names', () => {
    expect(storePartitionFilters(['Loja "X"'])[0]).toBe('store:"Loja \\"X\\""');
  });
});

describe('facetPartitionFilters', () => {
  it('limits named partitions and leaves the rest to the catch-all', () => {
    expect(facetPartitionFilters('categoryName', ['Moda', 'Casa', 'Games'], 2)).toEqual([
      'categoryName:"Moda"', 'categoryName:"Casa"', 'NOT categoryName:"Moda" AND NOT categoryName:"Casa"',
    ]);
  });
});
