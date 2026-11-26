import { describe, expect, it } from 'vitest';
import { PRODUCTS_PER_SITEMAP, productSitemapCount, productSitemapPage, selectSitemapProducts } from './sitemap-product-list';
const now = Date.parse('2026-11-26T12:00:00Z');
const fresh = '2026-11-26T04:00:00Z';
describe('product sitemap selection', () => {
  it('lists active fresh products with their sync date', () => {
    expect(selectSitemapProducts([{ objectID: 'MLB1', status: 'active', last_synced_at: fresh }], now)).toEqual([{ id: 'MLB1', lastmod: '2026-11-26T04:00:00.000Z' }]);
  });
  it('excludes out of stock, unavailable, hidden and stale products', () => {
    const hits = [
      { objectID: 'a-1', inStock: false }, { objectID: 'a-2', status: 'unavailable' }, { objectID: 'a-3', site_hidden: true },
      { objectID: 'a-4', price_review_status: 'pending' }, { objectID: 'a-5', last_synced_at: '2026-11-18T11:59:00Z' },
    ];
    expect(selectSitemapProducts(hits, now)).toEqual([]);
  });
  it('keeps only the cheapest variant of a shared group', () => {
    const hits = [{ objectID: 'awin-2', group_key: 'g', price: 90 }, { objectID: 'awin-1', group_key: 'g', price: 100 }, { objectID: 'awin-3', group_key: 'single:awin-3', price: 5 }];
    expect(selectSitemapProducts(hits, now).map(p => p.id)).toEqual(['awin-2', 'awin-3']);
  });
  it('splits into files of at most 45,000 URLs', () => {
    expect(PRODUCTS_PER_SITEMAP).toBe(45000);
    expect(productSitemapCount(90001)).toBe(3);
    const list = Array.from({ length: 45001 }, (_, i) => ({ id: `p${i}` }));
    expect(productSitemapPage(list, 2)).toHaveLength(1);
  });
});
