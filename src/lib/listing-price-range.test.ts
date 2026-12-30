import { describe, expect, it } from 'vitest';
import { parseListingPrice, recentDropFilter } from './listing-price-range';
import { categorySearch } from './category-pages';
import { activeFilterCount, applyListingChange, clearListingFilters, departmentTarget } from './listing-search';
import { priceFilter } from './listing-search';

describe('combined store and category filters', () => {
  it('preserves decimal cents in Brazilian and dot-decimal price input', () => {
    expect(parseListingPrice('149,90')).toBe(149.9);
    expect(parseListingPrice('149.90')).toBe(149.9);
    expect(parseListingPrice('1.249,90')).toBe(1249.9);
    expect(parseListingPrice('1.000')).toBe(1000);
    expect(parseListingPrice('')).toBeUndefined();
    expect(parseListingPrice('-10')).toBeUndefined();
    expect(parseListingPrice('abc')).toBeUndefined();
  });
  it('intersects price and recent-drop selection without removing the chosen type', () => {
    const first = applyListingChange({ tipo: 'tenis', pagina: 3 }, { kind: 'price', min: 150, max: 600 }, 'Moda');
    const combined = applyListingChange(first, { kind: 'recentDrop', value: true }, 'Moda');
    expect(combined).toMatchObject({ tipo: 'tenis', preco_min: 150, preco_max: 600, queda: true, pagina: 1 });
    expect(activeFilterCount(combined)).toBe(3);
    expect(clearListingFilters(combined)).toMatchObject({ tipo: undefined, preco_min: undefined, preco_max: undefined, queda: undefined, pagina: 1 });
  });
  it('keeps price/drop filters when a single type redirects to its category page', () => {
    const target = departmentTarget('moda', { tipo: 'tenis', preco_min: 100, preco_max: 500, queda: true }, [
      { department: 'Moda', slug: 'moda', total: 20, types: [{ type: 'Tênis', slug: 'tenis', count: 20, page: true }] },
    ]);
    expect(target.search).toMatchObject({ preco_min: 100, preco_max: 500, queda: true });
    expect(target.to).toBe('/categoria/$slug/$tipo');
  });
  it('uses only IDs returned by the existing drop data and fails closed for no drops', () => {
    expect(recentDropFilter(['awin-nike', 'awin-kabum', 'awin-nike'])).toBe('(objectID:"awin-nike" OR objectID:"awin-kabum")');
    expect(recentDropFilter([])).toBe('objectID:"__no_recent_price_drop__"');
    expect(categorySearch({ queda: true }).queda).toBe(true);
    expect(categorySearch({ queda: '"true"' }).queda).toBe(true);
    expect(categorySearch({ queda: 'false' }).queda).toBeUndefined();
  });
  it('keeps a zero maximum as an actual bound rather than removing the filter', () => {
    expect(parseListingPrice('0')).toBe(0);
    expect(categorySearch({ preco_max: 0 }).preco_max).toBe(0);
    expect(priceFilter(undefined, 0)).toBe('price <= 0');
    expect(activeFilterCount({ preco_max: 0 })).toBe(1);
  });
});