import { describe, expect, it } from 'vitest';
import { nearestCategory, relaxedQueries, significantWords } from './search-relaxation';

describe('relaxedQueries', () => {
  it('first ignores low-value words, then drops the last words', () => {
    expect(relaxedQueries('celular samsung barato')).toEqual(['celular samsung', 'celular']);
    expect(relaxedQueries('melhor fone de ouvido para corrida com bluetooth')).toEqual(['fone ouvido corrida bluetooth', 'fone ouvido corrida', 'fone ouvido', 'fone']);
  });
  it('drops the last words when no low-value word is present', () => {
    expect(relaxedQueries('tênis nike corrida')).toEqual(['tênis nike', 'tênis']);
  });
  it('has nothing to retry for a single meaningful word', () => {
    expect(relaxedQueries('notebook')).toEqual([]);
    expect(relaxedQueries('  ')).toEqual([]);
  });
});

describe('nearestCategory', () => {
  it('picks the site category with the most matching products across words', () => {
    expect(nearestCategory([{ Celulares: 40, Eletrônicos: 10 }, { Eletrônicos: 35 }, undefined])).toBe('Eletrônicos');
  });
  it('ignores values that are not site categories and returns null when nothing matches', () => {
    expect(nearestCategory([{ Outros: 99 }])).toBeNull();
    expect(nearestCategory([])).toBeNull();
  });
  it('uses only meaningful words to find the category', () => {
    expect(significantWords('celular barato para idoso')).toEqual(['celular', 'idoso']);
  });
});
