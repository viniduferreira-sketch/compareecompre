import { describe, expect, it } from 'vitest';
import { awinImages } from '../../scripts/awin-images.mjs';
import { pageOgImage, repairDeadFeedImages } from '../../scripts/awin-page-images.mjs';

describe('Awin dead feed photos (Stanley)', () => {
  const html = '<meta\n property="og:image"\n content="https://www.stanley1913.com.br/cdn/shop/files/copo.png?v=1&amp;w=1" >';
  it('reads og:image from the product page', () => {
    expect(pageOgImage(html, 'https://www.stanley1913.com.br/products/copo')).toBe('https://www.stanley1913.com.br/cdn/shop/files/copo.png?v=1&w=1');
  });
  it('page_image_url replaces dead feed images; empty means placeholder', () => {
    const row = { aw_image_url: 'https://images2.productserve.com/?url=x', merchant_image_url: 'https://old.example/a.jpg' };
    expect(awinImages({ ...row, page_image_url: 'https://shop.example/p.png' })).toEqual(['https://shop.example/p.png']);
    expect(awinImages({ ...row, page_image_url: '' })).toEqual([]);
    expect(awinImages(row)).toHaveLength(2);
  });
  it('repairs only when the feed images answer 410, using each product page', async () => {
    const fetchImpl = async (url: string) => {
      if (url.includes('old.example')) return new Response('', { status: 410 });
      if (url.endsWith('/gone')) return Object.assign(new Response('<meta property="og:image" content="https://shop.example/logo.png">', { headers: { 'content-type': 'text/html' } }), {});
      return Object.assign(new Response(html, { headers: { 'content-type': 'text/html' } }), {});
    };
    const rows: Record<string, string>[] = [
      { merchant_image_url: 'https://old.example/a.jpg', merchant_deep_link: 'https://www.stanley1913.com.br/produto/copo' },
      { merchant_image_url: 'https://old.example/b.jpg', merchant_deep_link: 'https://www.stanley1913.com.br/produto/copo' },
    ];
    expect(await repairDeadFeedImages(rows, { fetchImpl, delayMs: 0 })).toEqual({ repaired: 2, missing: 0, unavailable: 0, checked: true });
    expect(rows[0]!['page_image_url']).toBe('https://www.stanley1913.com.br/cdn/shop/files/copo.png?v=1&w=1');
    const live = [{ merchant_image_url: 'https://live.example/a.jpg' }];
    const ok = async () => new Response('', { headers: { 'content-type': 'image/jpeg' } });
    expect(await repairDeadFeedImages(live, { fetchImpl: ok, delayMs: 0 })).toEqual({ repaired: 0, missing: 0, unavailable: 0, checked: false });
    expect(live[0]).not.toHaveProperty('page_image_url');
  });
});
