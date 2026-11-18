import { describe, expect, it } from 'vitest';
import { gtinCandidates, median, pilotAffiliateUrl, pilotSellerName, savingsVsMain, selectPilotOffers, validGtin, verifiedAgo, type MlCatalogItem, type MlSeller } from './ml-pilot';

const seller = (id: number, level: string | null, lider: string | null = null): [number, MlSeller] => [id, { seller_id: id, nickname: `S${id}`, level_id: level, power_seller_status: lider }];
const item = (id: string, sellerId: number, price: number, extra: Partial<MlCatalogItem> = {}): MlCatalogItem => ({ item_id: id, seller_id: sellerId, price, condition: 'new', currency_id: 'BRL', ...extra });

describe('EAN normalization', () => {
  it('accepts leading zeros and 13/14 digits as the same code', () => {
    expect(validGtin('7891234567895')).toBe('07891234567895');
    expect(validGtin('07891234567895')).toBe('07891234567895');
  });
  it('rejects a wrong check digit', () => { expect(validGtin('7891234567890')).toBeNull(); });
  it('tries EAN-13 first, then 14 digits, then UPC-12', () => {
    expect(gtinCandidates('0012345678905')).toEqual(['0012345678905', '00012345678905', '012345678905']);
  });
});

describe('offer selection', () => {
  const sellers = new Map([seller(1, '5_green'), seller(2, '5_green', 'platinum'), seller(3, '4_light_green'), seller(4, '3_yellow'), seller(5, '5_green'), seller(6, '5_green'), seller(7, '5_green')]);
  it('keeps only new offers from green-reputation sellers', () => {
    const picked = selectPilotOffers('MLB1', [item('a', 1, 100), item('b', 3, 90), item('c', 4, 95), item('d', 2, 110, { condition: 'used' })], sellers);
    expect(picked.map(o => o.item_id)).toEqual(['a']);
  });
  it('excludes an official store without green reputation', () => {
    expect(selectPilotOffers('MLB1', [item('a', 4, 100, { official_store_id: 9 })], sellers)).toEqual([]);
  });
  it('discards prices below 60% of the median and keeps the three cheapest', () => {
    const items = [item('cheap', 1, 59), item('b', 2, 100), item('c', 5, 101), item('d', 6, 102), item('e', 7, 103)];
    expect(median(items.map(i => i.price))).toBe(101);
    expect(selectPilotOffers('MLB1', items, sellers).map(o => o.item_id)).toEqual(['b', 'c', 'd']);
  });
  it('keeps a price at exactly 60% of the median', () => {
    expect(selectPilotOffers('MLB1', [item('a', 1, 60), item('b', 2, 100), item('c', 5, 100)], sellers).map(o => o.item_id)).toEqual(['a', 'b', 'c']);
  });
  it('never repeats the page’s own listing and keeps one offer per seller', () => {
    const picked = selectPilotOffers('MLB1', [item('own', 1, 90), item('x', 2, 100), item('y', 2, 95)], sellers, 'own');
    expect(picked.map(o => o.item_id)).toEqual(['y']);
  });
  it('builds the seller-specific affiliate link', () => {
    expect(pilotAffiliateUrl('MLB1', 'MLB2')).toBe('https://www.mercadolivre.com.br/p/MLB1?pdp_filters=item_id:MLB2&matt_tool=15523479&matt_word=compareecompre');
  });
});

describe('seller display name', () => {
  it('shows the real nickname only for official stores and MercadoLíder', () => {
    expect(pilotSellerName({ seller_nickname: 'Loja Samsung', official_store: true, mercado_lider: null })).toBe('Loja Samsung');
    expect(pilotSellerName({ seller_nickname: 'JOAO123', official_store: false, mercado_lider: 'platinum' })).toBe('JOAO123');
  });
  it('hides the nickname of plain green sellers', () => {
    expect(pilotSellerName({ seller_nickname: 'JOAO123', official_store: false, mercado_lider: null })).toBe('Vendedor do Mercado Livre');
  });
});

describe('savings versus the main offer', () => {
  it('reports the difference when the cheapest offer beats the main one', () => {
    expect(savingsVsMain(900, 1000)).toEqual({ diff: 100, pct: 10 });
  });
  it('stays silent without a main price, a tie, a more expensive offer or a sub-1% difference', () => {
    expect(savingsVsMain(900, null)).toBeNull();
    expect(savingsVsMain(1000, 1000)).toBeNull();
    expect(savingsVsMain(1100, 1000)).toBeNull();
    expect(savingsVsMain(999, 1000)).toBeNull();
  });
});

describe('seller sales count', () => {
  it('carries the sales count into the selected offer and defaults to null', () => {
    const withSales = new Map<number, MlSeller>([[1, { seller_id: 1, nickname: 'S1', level_id: '5_green', power_seller_status: null, sales: 1234 }]]);
    const without = new Map<number, MlSeller>([[1, { seller_id: 1, nickname: 'S1', level_id: '5_green', power_seller_status: null }]]);
    expect(selectPilotOffers('MLB1', [item('a', 1, 100)], withSales)[0]!.seller_sales).toBe(1234);
    expect(selectPilotOffers('MLB1', [item('a', 1, 100)], without)[0]!.seller_sales).toBeNull();
  });
});

describe('verified ago', () => {
  const now = Date.parse('2026-11-18T12:00:00Z');
  it('formats minutes and hours', () => {
    expect(verifiedAgo('2026-11-18T11:40:00Z', now)).toBe('verificado há 20 min');
    expect(verifiedAgo('2026-11-18T07:00:00Z', now)).toBe('verificado há 5 h');
  });
});
