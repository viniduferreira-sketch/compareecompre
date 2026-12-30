import { describe, expect, it } from 'vitest';
import { productPriceSummary } from './product-summary';

const text = (input: Parameters<typeof productPriceSummary>[0]) => productPriceSummary(input)?.replace(/\u00a0/g, ' ') ?? null;

describe('product price summary', () => {
  it('states current price, number of stores, lowest registered price and verification date', () => {
    expect(text({
      price: 120, store: 'Loja A',
      offers: [{ store: 'Loja A', price: 120 }, { store: 'Loja B', price: 99.9 }, { store: 'Loja C', price: 150 }],
      priceHistory: [{ date: '2026-11-20T15:00:00Z', price: 89.9 }, { date: '2026-12-01T15:00:00Z', price: 120 }],
      lastSyncedAt: '2026-12-17T12:00:00Z',
    })).toBe('Comparamos este produto em 3 lojas parceiras e o menor preço hoje é R$ 99,90, na Loja B. O menor preço que já registramos foi R$ 89,90, em 20/11/2026. Preço verificado pela última vez em 17/12/2026.');
  });
  it('a product found in one store never claims a comparison', () => {
    expect(text({ price: 50, store: 'Loja A', offers: [{ store: 'Loja A', price: 50 }], priceHistory: [], lastSyncedAt: null }))
      .toBe('Hoje este produto custa R$ 50,00 na Loja A, a única loja parceira em que o encontramos.');
  });
  it('leaves out the lowest price when nothing was registered and the date when it is missing or invalid', () => {
    const summary = text({ price: 50, store: 'Loja A', offers: [], priceHistory: [], lastSyncedAt: 'sem data' });
    expect(summary).not.toMatch(/registramos|verificado/);
  });
  it('says so when today is the lowest registered price', () => {
    expect(text({ price: 80, store: 'Loja A', offers: [], priceHistory: [{ date: '2026-12-10T15:00:00Z', price: 80 }, { date: '2026-12-01T15:00:00Z', price: 95 }] }))
      .toContain('Este é o menor preço que já registramos, visto pela primeira vez em 10/12/2026.');
  });
  it('returns nothing without a price', () => {
    expect(productPriceSummary({ price: null, store: 'Loja A', offers: [], priceHistory: [] })).toBeNull();
  });
});
