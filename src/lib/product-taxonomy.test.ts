import { describe, expect, it } from 'vitest';
import { classifyProduct } from './product-taxonomy';

const c = (title: string, extra: Record<string, string> = {}) => classifyProduct({ title, ...extra });

describe('departments and types', () => {
  it('motorcycle and car parts go to Automotivo, never Esportes', () => {
    expect(c('Kit Relação CG 160 Titan', { categoryName: 'Esportes' }).department).toBe('Automotivo');
    expect(c('Capacete LS2 FF353 Rapid', { categoryName: 'Esportes' }).department).toBe('Automotivo');
  });
  it('books and stationery go to Livros e Papelaria, never Games', () => {
    expect(c('Livro O Pequeno Príncipe', { categoryName: 'Games' }).department).toBe('Livros e Papelaria');
    expect(c('Caderno Universitário 10 Matérias').department).toBe('Livros e Papelaria');
  });
  it('toys go to Brinquedos', () => { expect(c('LEGO Technic Carro Esportivo 42161', { categoryName: 'Games' })).toEqual({ department: 'Brinquedos', type: 'Blocos de montar' }); });
  it('tools go to Ferramentas e Construção', () => { expect(c('Furadeira de Impacto 650W Bosch').department).toBe('Ferramentas e Construção'); });
  it('food and drinks go to Alimentos e Bebidas', () => {
    expect(c('Vinho Tinto Chileno Cabernet 750ml')).toEqual({ department: 'Alimentos e Bebidas', type: 'Bebidas' });
    expect(c('Azeite Extra Virgem 500ml').department).toBe('Alimentos e Bebidas');
  });
  it('supplements go to Saúde', () => { expect(c('Whey Protein Concentrado 900g')).toEqual({ department: 'Saúde', type: 'Suplementos' }); });
  it('console covers are game accessories and an English model name is not a book', () => {
    expect(c('Tampas do Console PlayStation 5 Sony, Emerald Green')).toEqual({ department: 'Games', type: 'Acessórios para games' });
    expect(c('Book 1', { store: 'Nike BR', product_type: 'Tênis' }).department).toBe('Moda');
  });
  it('the existing departments keep their products', () => {
    expect(c('Tênis Nike Revolution 7 Masculino', { categoryName: 'Moda' })).toEqual({ department: 'Moda', type: 'Tênis' });
    expect(c('Smart TV LG 50" 4K NanoCell', { categoryName: 'Eletrônicos' })).toEqual({ department: 'Eletrônicos', type: 'Televisores' });
  });
});
