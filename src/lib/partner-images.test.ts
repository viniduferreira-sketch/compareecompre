import { describe, expect, it } from 'vitest';
import { lomadeeImages, lomadeeTitle, normalizeLomadeeProduct } from './lomadee-catalog';
import { awinImages } from '../../scripts/awin-images.mjs';
import { pageOgImage, repairDeadFeedImages } from '../../scripts/awin-page-images.mjs';

const pricing = [{ price: 10, listPrice: 12 }];
describe('Lomadee photos and names', () => {
  it('Catran: uses the option photo, never the .html product page', () => {
    const url = 'https://www.catran.com.br/mesa/lugar-americano.html?codbar=1';
    expect(lomadeeImages({ url, images: [{ url }], options: [{ images: [{ url: 'https://www.catran.com.br/catran/fotos/Lugar__OV1.jpg' }], pricing }] }))
      .toEqual(['https://www.catran.com.br/catran/fotos/Lugar__OV1.jpg']);
  });
  it('PCYES: serves the Oderco file through the store image route and drops the page address', () => {
    const url = 'https://www.pcyes.com.br/monitor-gamer';
    expect(lomadeeImages({ url, images: [{ url }], options: [{ images: [{ url: 'https://cdn.oderco.com.br/produtos/325742/4F80' }], pricing }] }))
      .toEqual(['https://www.pcyes.com.br/api/pcyes/image/cdn.oderco.com.br/produtos/325742/4F80']);
  });
  it('no valid photo leaves the list empty (site placeholder)', () => {
    const url = 'https://www.catran.com.br/x.html';
    const p = normalizeLomadeeProduct({ id: '1', organizationId: 'org', name: 'Fronha', url, images: [{ url }], options: [{ pricing }] }, { name: 'Catran' }, 'https://lmdee.link/a', '2026-11-17T00:00:00Z');
    expect(p?.imageUrl).toBeNull(); expect(p?.images).toEqual([]);
  });
  it('decodes HTML codes in names', () => {
    expect(lomadeeTitle('Kit 2 pe&#xE7;as Cinza &#xC1;rtico&#x3B; SSD 2,5&quot;')).toBe('Kit 2 peças Cinza Ártico; SSD 2,5"');
  });
});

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
