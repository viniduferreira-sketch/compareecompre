import { describe, expect, it } from 'vitest';
import { LEGACY_SYNC_TS, listedFilter, listingFields } from './listing-fields';
import { listedStoreCounts } from './monitored-stores';
import { normalizeAwinProduct } from './awin-catalog';
import { repairDeadFeedImages } from '../../scripts/awin-page-images.mjs';

describe('listing counts match listed products', () => {
  it('marks products without a valid photo and stamps the sync time', () => {
    expect(listingFields({ imageUrl: null, last_synced_at: '2026-11-17T00:00:00Z' })).toEqual({ image_missing: true, last_synced_ts: 1794873600 });
    expect(listingFields({ imageUrl: 'https://shop.example/a.jpg' })).toEqual({ image_missing: false, last_synced_ts: LEGACY_SYNC_TS });
  });
  it('fresh filter keeps only products synced in the last 48 hours', () => {
    const now = Date.parse('2026-11-17T00:00:00Z');
    expect(listedFilter(true, now)).toBe(`NOT image_missing:true AND last_synced_ts >= ${now / 1000 - 48 * 3600}`);
    expect(listedFilter(false, now)).toBe('NOT image_missing:true');
  });
  it('store directory uses fresh counts, or all listed when a store has none fresh', () => {
    expect(listedStoreCounts({ Catran: 79 }, { Catran: 311, Shopee: 36 })).toEqual({ Catran: 79, Shopee: 36 });
  });
});

describe('Stanley products whose page is gone become unavailable', () => {
  it('404, home-page redirects and logo-only pages mark the row; server errors do not', async () => {
    const page = (url: string, body: string, status = 200) => Object.defineProperty(new Response(body, { status, headers: { 'content-type': 'text/html' } }), 'url', { value: url });
    const logo = '<meta property="og:image" content="https://shop.example/logo.png">';
    const fetchImpl = async (url: string) => {
      if (url.includes('old.example')) return new Response('', { status: 410 });
      if (url.endsWith('/removed')) return page(url, '', 404);
      if (url.endsWith('/home')) return page('https://shop.example/', logo);
      if (url.endsWith('/busy')) return new Response('', { status: 503 });
      if (url.includes('/logo-')) return page(url, logo);
      return page(url, '<meta property="og:image" content="https://shop.example/p.png">');
    };
    const rows: Record<string, string>[] = ['ok', 'removed', 'home', 'busy', ...[1, 2, 3, 4, 5, 6].map(i => `logo-${i}`)]
      .map(p => ({ merchant_image_url: `https://old.example/${p}.jpg`, merchant_deep_link: `https://shop.example/${p}` }));
    const result = await repairDeadFeedImages(rows, { fetchImpl, delayMs: 0 });
    expect(result).toMatchObject({ repaired: 1, unavailable: 8 });
    const byPage = Object.fromEntries(rows.map(r => [r['merchant_deep_link']!.split('/').pop(), r['page_unavailable'] ?? '']));
    expect(byPage).toMatchObject({ ok: '', removed: '1', home: '1', busy: '', 'logo-1': '1' });
    const base = { aw_product_id: '1', merchant_id: '30599', product_name: 'Copo', merchant_name: 'Stanley BR', search_price: '220', aw_deep_link: 'https://www.awin1.com/pclick.php', currency: 'BRL' };
    expect(normalizeAwinProduct({ ...base, page_unavailable: '1' }, '2026-11-17T00:00:00Z')?.status).toBe('unavailable');
    expect(normalizeAwinProduct(base, '2026-11-17T00:00:00Z')?.status).toBe('active');
  });
});
