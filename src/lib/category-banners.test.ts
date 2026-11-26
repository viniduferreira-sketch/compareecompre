import { describe, expect, it } from 'vitest';
import { bannerDiscount, firstSentence, genericBannerCopy, latestTimestamp, qualifyingStores, storeBannerCopy, storeInitials } from './category-banners';

describe('category banners', () => {
  it('keeps only stores with at least 15 products, top 3 by count', () => {
    const picked = qualifyingStores([{ value: 'A', count: 14 }, { value: 'B', count: 15 }, { value: 'C', count: 90 }, { value: 'D', count: 40 }, { value: 'E', count: 20 }]);
    expect(picked.map(s => s.value)).toEqual(['C', 'D', 'E']);
  });
  it('returns no store when none reaches 15', () => {
    expect(qualifyingStores([{ value: 'A', count: 14 }])).toEqual([]);
  });
  it('builds the store banner copy and link', () => {
    const copy = storeBannerCopy({ store: 'Lego BR', count: 30, topType: 'Sets e blocos de montar', photos: [], maxDiscount: null, latestSync: null }, 'Brinquedos');
    expect(copy.eyebrow).toBe('OFERTAS EM BRINQUEDOS');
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
  it('headlines the highest real discount when available', () => {
    const copy = storeBannerCopy({ store: 'C&A', count: 30, topType: 'Camisetas', photos: [], maxDiscount: 37, latestSync: null }, 'Moda');
    expect(copy.title).toBe('Camisetas com até 37% de desconto');
  });
  it('takes the largest discount, ignoring suspicious ones above 70% and tiny ones', () => {
    expect(bannerDiscount([{ price: 63, originalPrice: 100 }, { price: 80, originalPrice: 100 }, { price: 10, originalPrice: 100 }])).toBe(37);
    expect(bannerDiscount([{ price: 98, originalPrice: 100 }, { price: 50, originalPrice: null }])).toBeNull();
  });
  it('picks the newest verification time and store initials', () => {
    expect(latestTimestamp(['2026-11-25T10:00:00Z', null, '2026-11-26T09:00:00Z'])).toBe('2026-11-26T09:00:00Z');
    expect(storeInitials('Mercado Livre')).toBe('ML');
    expect(storeInitials('FUNKO')).toBe('FU');
  });
});
