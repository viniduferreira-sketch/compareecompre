import { describe, expect, it } from 'vitest';
import { firstSentence, genericBannerCopy, qualifyingStores, storeBannerCopy } from './category-banners';

describe('category banners', () => {
  it('keeps only stores with at least 15 products, top 3 by count', () => {
    const picked = qualifyingStores([{ value: 'A', count: 14 }, { value: 'B', count: 15 }, { value: 'C', count: 90 }, { value: 'D', count: 40 }, { value: 'E', count: 20 }]);
    expect(picked.map(s => s.value)).toEqual(['C', 'D', 'E']);
  });
  it('returns no store when none reaches 15', () => {
    expect(qualifyingStores([{ value: 'A', count: 14 }])).toEqual([]);
  });
  it('builds the store banner copy and link', () => {
    const copy = storeBannerCopy({ store: 'Lego BR', count: 30, topType: 'Sets e blocos de montar', imageUrl: null, imageAlt: null }, 'Brinquedos');
    expect(copy.eyebrow).toBe('COMPRE NA LEGO');
    expect(copy.title).toBe('Sets e blocos de montar na Lego');
    expect(copy.buttonLabel).toBe('Ver ofertas da Lego');
    expect(copy.href).toBe('/lojas-monitoradas?loja=Lego%20BR');
  });
  it('generic banner uses the first sentence of the description', () => {
    const copy = genericBannerCopy('Games', 'Consoles e jogos. Mais texto aqui.');
    expect(copy.eyebrow).toBe('OFERTAS EM GAMES');
    expect(copy.description).toBe('Consoles e jogos.');
    expect(firstSentence('Sem ponto')).toBe('Sem ponto');
  });
});
