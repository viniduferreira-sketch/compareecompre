import { describe, expect, it } from 'vitest';
import { awinProductChanged, splitAwinChanges } from './awin-change-detection';

const base = { objectID: 'awin-1-a', price: 199.9, originalPrice: 249.9, inStock: true, status: 'active', imageUrl: 'https://x/a.jpg', title: 'Tênis', affiliateUrl: 'https://aw/a' };

describe('Awin change detection', () => {
  it('product never stored counts as changed', () => expect(awinProductChanged(base, undefined)).toBe(true));
  it('same price, stock, status and image is unchanged', () => expect(awinProductChanged(base, { ...base })).toBe(false));
  it('price change is detected', () => expect(awinProductChanged({ ...base, price: 189.9 }, base)).toBe(true));
  it('stock change is detected', () => expect(awinProductChanged({ ...base, inStock: false }, base)).toBe(true));
  it('status change is detected', () => expect(awinProductChanged({ ...base, status: 'unavailable' }, base)).toBe(true));
  it('image change is detected', () => expect(awinProductChanged({ ...base, imageUrl: 'https://x/b.jpg' }, base)).toBe(true));
  it('splits a batch into changed and unchanged', () => {
    const { changed, unchanged } = splitAwinChanges([base, { ...base, objectID: 'awin-1-b' }], new Map([['awin-1-a', base]]));
    expect(changed.map(p => p.objectID)).toEqual(['awin-1-b']);
    expect(unchanged.map(p => p.objectID)).toEqual(['awin-1-a']);
  });
});
