import { describe, expect, it } from 'vitest';
import type { CategorySearch } from './category-pages';
import { RETIRED_TYPE_SLUGS, typeBySlug, typeSlug, applyListingChange, sameListingSearch, clearListingFilters, DISCOUNT_OPTIONS, departmentTarget, formatTypeParam, hasTypePage, parseTypeParam, selectionFilters, TYPE_FILTER_VISIBLE, typeHead, typeIntroduction, type DepartmentTaxonomy } from './listing-search';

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
  it('introduction is one short sentence with the real count and price range, without brands or stores', () => {
    const text = typeIntroduction({ type: 'Tênis', department: 'Moda', total: 1234, minPrice: 99.9, maxPrice: 1299 }).replace(/\u00a0/g, ' ');
    expect(text).toBe('1.234 produtos de Tênis em Moda, com preços de R$ 99,90 a R$ 1.299,00.');
    expect(text).not.toMatch(/marca|loja/i);
  });
  it('a subcategory named like its category is written once in the title and the introduction', () => {
    const title = (department: string, type: string) => typeHead({ department, type, page: 1, filtered: false }).meta.find(m => 'title' in m);
    expect(title('Celulares', 'Celulares')).toEqual({ title: 'Celulares: compare preços | Compare e Compre' });
    expect(title('Brinquedos', 'Brinquedos')).toEqual({ title: 'Brinquedos: compare preços | Compare e Compre' });
    expect(title('Ferramentas e Construção', 'Ferramentas')).toEqual({ title: 'Ferramentas: compare preços | Compare e Compre' });
    expect(title('Moda', 'Tênis')).toEqual({ title: 'Tênis em Moda: compare preços | Compare e Compre' });
    expect(typeIntroduction({ type: 'Celulares', department: 'Celulares', total: 2, minPrice: null, maxPrice: null })).toBe('2 produtos de Celulares.');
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

describe('subcategory addresses', () => {
  it('no subcategory repeats the slug of a department', async () => {
    const { TYPE_RULES } = await import('./product-taxonomy');
    const { PRODUCT_CATEGORIES } = await import('./category-pages');
    const departments = new Set(PRODUCT_CATEGORIES.map(c => c.slug));
    expect([...new Set(TYPE_RULES.map(rule => rule.name))].filter(name => departments.has(typeSlug(name)))).toEqual([]);
  });
  it('renamed addresses keep their type and the old ones redirect', () => {
    expect(typeSlug('Celulares')).toBe('smartphones');
    expect(typeSlug('Brinquedos')).toBe('brinquedos-infantis');
    expect(typeBySlug('smartphones')).toBe('Celulares');
    expect(typeBySlug('celulares')).toBeNull();
    expect(RETIRED_TYPE_SLUGS).toMatchObject({ celulares: 'smartphones', brinquedos: 'brinquedos-infantis' });
  });
});
