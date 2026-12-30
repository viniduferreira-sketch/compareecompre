import { describe, expect, it } from 'vitest';
import { chooseStorePromo, couponBadge, diverseExamples, couponIsCurrent, couponValidity, couponVerified, type StorePromoCoupon, type StorePromoDrop } from './store-promo';

const coupon = (id: string): StorePromoCoupon => ({ id, source: 'lomadee', store: 'Brinox', title: '10% OFF', description: null, code: 'X', affiliate_url: 'https://x', expires_at: null, last_synced_at: '2026-11-18T12:05:00Z' });
const drop = (id: string): StorePromoDrop => ({ id, title: id, imageUrl: null, previousPrice: 100, currentPrice: 90, dropPercent: 10 });

describe('store promo version', () => {
  it('shows store coupons first, at most 3, keeping the total for the link', () => {
    const p = chooseStorePromo([1, 2, 3, 4, 5].map(n => coupon(String(n))), [drop('a'), drop('b'), drop('c')], 10);
    expect(p).toMatchObject({ kind: 'coupons', total: 5 });
    expect(p.kind === 'coupons' && p.coupons.length).toBe(3);
  });
  it('shows price drops only with at least 3 drops and no store coupon', () => {
    expect(chooseStorePromo([], [drop('a'), drop('b'), drop('c'), drop('d')], 10)).toMatchObject({ kind: 'drops', count: 4 });
    expect(chooseStorePromo([], [drop('a'), drop('b')], 10)).toEqual({ kind: 'generic', otherCoupons: 10 });
  });
  it('falls back to nothing when no coupon exists anywhere', () => {
    expect(chooseStorePromo([], [], 0)).toEqual({ kind: 'none' });
  });
});

describe('coupon details', () => {
  it('hides expired coupons and keeps open-ended ones', () => {
    const now = Date.parse('2026-11-18T12:00:00Z');
    expect(couponIsCurrent({ expires_at: '2026-11-18T11:59:00Z' }, now)).toBe(false);
    expect(couponIsCurrent({ expires_at: null }, now)).toBe(true);
    expect(couponIsCurrent({ starts_at: '2026-11-19T00:00:00Z', expires_at: null }, now)).toBe(false);
  });
  it('labels missing validity and verification time in São Paulo', () => {
    expect(couponValidity(null)).toBe('Validade não informada');
    expect(couponVerified('2026-11-18T12:05:00Z')).toBe('Verificado em 18/11 09:05');
  });
});

describe('compact block details', () => {
  it('labels chips with percent, reais, free shipping or Cupom', () => {
    expect(couponBadge('Cupom de 10% off em todo o site')).toBe('10%');
    expect(couponBadge('Cupom de R$ 50,00 de desconto na Panela')).toBe('R$ 50');
    expect(couponBadge('R$ 1.200,50 de desconto')).toBe('R$ 1.200,50');
    expect(couponBadge('Frete grátis para o Sul')).toBe('Frete grátis');
    expect(couponBadge('Cupom exclusivo', null)).toBe('Cupom');
  });
  it('prefers examples of different product types, in drop order', () => {
    const d = (id: string, productType: string | null) => ({ id, productType });
    expect(diverseExamples([d('a', 'Tênis'), d('b', 'Tênis'), d('c', 'Camisetas'), d('d', 'Bonés')], 3).map(x => x.id)).toEqual(['a', 'c', 'd']);
    expect(diverseExamples([d('a', 'Tênis'), d('b', 'Tênis'), d('c', 'Tênis')], 3).map(x => x.id)).toEqual(['a', 'b', 'c']);
  });
});
