import { describe, expect, it } from 'vitest';
import { CATEGORY_MENU } from './category-menu';
import { categorySearch } from './category-pages';
import { parseTypeParam } from './listing-search';

describe('category mega menu', () => {
  it('lists the 12 departments in the requested order', () => {
    expect(CATEGORY_MENU.map(d => d.label)).toEqual(['Eletrônicos', 'Moda', 'Casa', 'Celulares', 'Games', 'Beleza e Saúde', 'Esportes', 'Brinquedos', 'Automotivo', 'Ferramentas e Construção', 'Livros e Papelaria', 'Alimentos e Bebidas']);
  });
  it('links a subcategory to its department page with the same tipo filter', () => {
    const moda = CATEGORY_MENU.find(d => d.slug === 'moda')!;
    const tenis = moda.types.find(t => t.name === 'Tênis')!;
    const url = new URL(tenis.href, 'https://x.com');
    expect(url.pathname).toBe('/categoria/moda');
    expect(parseTypeParam(categorySearch(Object.fromEntries(url.searchParams)).tipo, 'Moda')).toEqual([{ department: 'Moda', type: 'Tênis' }]);
  });
});
