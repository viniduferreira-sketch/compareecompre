import { describe, expect, it } from 'vitest';
import type { CategorySearch } from './category-pages';
import { applyListingChange, sameListingSearch, clearListingFilters, DISCOUNT_OPTIONS, departmentTarget, formatTypeParam, hasTypePage, parseTypeParam, selectionFilters, TYPE_FILTER_VISIBLE, typeHead, typeIntroduction, type DepartmentTaxonomy } from './listing-search';

const taxonomy: DepartmentTaxonomy = [{ department: 'Moda', slug: 'moda', total: 30, types: [{ type: 'Tênis', slug: 'tenis', count: 20, page: true }, { type: 'Meias', slug: 'meias', count: 9, page: false }] }];

describe('type filter and type pages', () => {
  it('shows the eight largest types before "Ver todos"', () => { expect(TYPE_FILTER_VISIBLE).toBe(8); });
  it('a type gets its own page only with 10 or more products, never "Outros"', () => {
    expect(hasTypePage('Tênis', 10)).toBe(true);
    expect(hasTypePage('Tênis', 9)).toBe(false);
    expect(hasTypePage('Outros', 500)).toBe(false);
  });
  it('types are multiple choice and every change returns to page 1', () => {
    const one = applyListingChange<CategorySearch>({ pagina: 4 }, { kind: 'type', ref: { department: 'Moda', type: 'Tênis' } }, 'Moda');
    const two = applyListingChange(one, { kind: 'type', ref: { department: 'Moda', type: 'Meias' } }, 'Moda');
    expect(one.pagina).toBe(1);
    expect(parseTypeParam(two.tipo, 'Moda').map(t => t.type)).toEqual(['Tênis', 'Meias']);
    const back = applyListingChange(two, { kind: 'type', ref: { department: 'Moda', type: 'Tênis' } }, 'Moda');
    expect(parseTypeParam(back.tipo, 'Moda').map(t => t.type)).toEqual(['Meias']);
  });
  it('one chosen type with a page opens that page; two types stay on the department page', () => {
    expect(departmentTarget('moda', { tipo: 'tenis' }, taxonomy)).toMatchObject({ to: '/categoria/$slug/$tipo', params: { slug: 'moda', tipo: 'tenis' } });
    expect(departmentTarget('moda', { tipo: 'meias' }, taxonomy).to).toBe('/categoria/$slug');
    expect(departmentTarget('moda', { tipo: formatTypeParam([{ department: 'Moda', type: 'Tênis' }, { department: 'Moda', type: 'Meias' }], 'Moda') }, taxonomy).to).toBe('/categoria/$slug');
  });
  it('types from different departments keep their department in /ofertas and /busca', () => {
    const value = formatTypeParam([{ department: 'Moda', type: 'Tênis' }, { department: 'Esportes', type: 'Tênis' }]);
    expect(parseTypeParam(value)).toEqual([{ department: 'Moda', type: 'Tênis' }, { department: 'Esportes', type: 'Tênis' }]);
  });
});

describe('general filters', () => {
  it('offers minimum discounts of 10, 20, 30 and 50%', () => { expect([...DISCOUNT_OPTIONS]).toEqual([10, 20, 30, 50]); });
  it('builds price, discount, store, brand and free-shipping filters', () => {
    const f = selectionFilters({ types: [], brand: 'Nike', store: 'Nike BR', freeShipping: true, priceMin: 100, priceMax: 300, discount: 20, attributes: {} });
    expect(f.price).toBe('price >= 100 AND price <= 300');
    expect(f.discount).toBe('discountPercent >= 20');
    expect(f.brand).toEqual([['brand:Nike']]);
    expect(f.store).toEqual([['store:Nike BR']]);
    expect(f.freeShipping).toEqual([['freeShipping:true']]);
  });
  it('"Limpar" removes every filter but keeps the sort', () => {
    expect(clearListingFilters({ tipo: 'tenis', marca: 'nike', preco_min: 10, desconto: 30, frete: 'true', ordem: 'menor-preco', pagina: 3 })).toMatchObject({ tipo: undefined, marca: undefined, preco_min: undefined, desconto: undefined, frete: undefined, ordem: 'menor-preco', pagina: 1 });
  });
});

describe('type page content', () => {
  it('introduction uses the real count, price range, brands and stores', () => {
    const text = typeIntroduction({ type: 'Tênis', department: 'Moda', total: 1234, minPrice: 99.9, maxPrice: 1299, brands: [{ value: 'Nike', count: 5 }, { value: 'Adidas', count: 4 }], stores: [{ value: 'Nike BR', count: 9 }] });
    expect(text).toContain('1.234');
    expect(text).toContain('99,90');
    expect(text).toContain('Nike');
    expect(text).toContain('Nike BR');
  });
  it('filtered type pages are noindex and canonical to the type page', () => {
    const head = typeHead({ department: 'Moda', type: 'Tênis', page: 1, filtered: true });
    expect(head.links).toEqual([{ rel: 'canonical', href: 'https://compareecompre.com/categoria/moda/tenis' }]);
    expect(head.meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
    expect(typeHead({ department: 'Moda', type: 'Tênis', page: 1, filtered: false }).meta.some(m => 'name' in m && m.name === 'robots')).toBe(false);
  });
});

describe('mobile staged filters', () => {
  it('ticking several types builds one draft without leaving the department page', () => {
    const one = applyListingChange<CategorySearch>({ pagina: 1 }, { kind: 'type', ref: { department: 'Moda', type: 'Tênis' } }, 'Moda');
    const two = applyListingChange(one, { kind: 'type', ref: { department: 'Moda', type: 'Meias' } }, 'Moda');
    expect(two.tipo).toBe('tenis,meias');
    expect(departmentTarget('moda', two, taxonomy).to).toBe('/categoria/$slug');
  });
  it('applies only when the draft differs from the current filters (page ignored)', () => {
    expect(sameListingSearch({ tipo: 'tenis', pagina: 3 }, { tipo: 'tenis', pagina: 1, marca: undefined })).toBe(true);
    expect(sameListingSearch({ tipo: 'tenis' }, { tipo: 'tenis,meias' })).toBe(false);
  });
});
