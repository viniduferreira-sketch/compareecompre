import { describe, expect, it } from 'vitest';
import { onePerProduct, priceDropProductKey } from './price-drops';

describe('price drops grouping', () => {
  it('joins same-store items whose names differ only by size or colour', () => {
    const a = priceDropProductKey('adidas BR', 'Camiseta Essentials Big Logo Homem adidas P Preta');
    expect(priceDropProductKey('adidas BR', 'Camiseta Essentials Big Logo Homem adidas GG Branca')).toBe(a);
    expect(priceDropProductKey('adidas BR', 'Camiseta Essentials Big Logo Homem adidas 42')).toBe(a);
    expect(priceDropProductKey('adidas BR', 'Camiseta Essentials Big Logo Homem adidas', 'vermelho/preto/branco')).toBe(a);
    expect(priceDropProductKey('adidas BR', 'Camiseta Essentials Big Logo Homem adidas M', 'Roxa')).toBe(a);
  });
  it('treats only numbers from 30 to 48 as sizes', () => {
    const base = priceDropProductKey('Mizuno', 'Tênis Mizuno Wave 30 Preto');
    expect(priceDropProductKey('Mizuno', 'Tênis Mizuno Wave 48 Azul')).toBe(base);
    expect(priceDropProductKey('Mizuno', 'Tênis Mizuno Wave 29 Preto')).not.toBe(base);
    expect(priceDropProductKey('Mizuno', 'Tênis Mizuno Wave 49 Preto')).not.toBe(base);
    expect(priceDropProductKey('Nike', 'Tênis Revolution 7 Preto')).not.toBe(priceDropProductKey('Nike', 'Tênis Revolution 8 Preto'));
    expect(priceDropProductKey('adidas', 'Camisa Flamengo 25/26 G')).not.toBe(priceDropProductKey('adidas', 'Camisa Flamengo 24/25 G'));
  });
  it('keeps different stores and different names apart', () => {
    expect(priceDropProductKey('Nike', 'Tênis Revolution 7 Preto')).not.toBe(priceDropProductKey('adidas BR', 'Tênis Revolution 7 Preto'));
    expect(priceDropProductKey('Nike', 'Tênis Revolution Preto')).not.toBe(priceDropProductKey('Nike', 'Tênis Pegasus Preto'));
  });
  it('shows one card per product and at most 15 per store', () => {
    const items = [
      ...Array.from({ length: 20 }, (_, i) => ({ store: 'Loja A', title: `Produto ${String.fromCharCode(65 + i)}${String.fromCharCode(65 + i)}x` })),
      { store: 'Loja A', title: 'Produto AAx G' },
      { store: 'Loja B', title: 'Produto AAx' },
    ];
    const out = onePerProduct(items, i => ({ store: i.store, key: priceDropProductKey(i.store, i.title) }));
    expect(out.filter(i => i.store === 'Loja A')).toHaveLength(15);
    expect(out.filter(i => i.title.startsWith('Produto AAx'))).toHaveLength(2);
    expect(out.filter(i => i.store === 'Loja B')).toHaveLength(1);
  });
});
