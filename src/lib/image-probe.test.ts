import { describe, expect, it } from 'vitest';
import { photoVerdict, placeholderHashes, markMissingFeedPhotos } from '../../scripts/image-probe.mjs';

const ok = { status: 200, contentType: 'image/jpeg', finalUrl: 'https://x.com/a.jpg', size: { width: 200, height: 200 } };
describe('photo check', () => {
  it('marks non-200 answers', () => expect(photoVerdict({ ...ok, status: 403 })).toBe('http_403'));
  it('marks non-image bodies', () => expect(photoVerdict({ ...ok, contentType: 'text/html' })).toBe('not_image'));
  it('marks redirects ending in noimage.gif', () => expect(photoVerdict({ ...ok, contentType: 'image/gif', finalUrl: 'https://images2.productserve.com/noimage.gif' })).toBe('noimage'));
  it('marks pictures smaller than 100x100', () => {
    expect(photoVerdict({ ...ok, size: { width: 99, height: 300 } })).toBe('too_small');
    expect(photoVerdict({ ...ok, size: { width: 100, height: 100 } })).toBeNull();
  });
  it('treats the same photo on 8 different products of one store as placeholder, not variants', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ store: 'Loja', hash: 'h', title: `${['Salgadinho','Perfume','Vaso','Panela','Sabonete'][i % 5]} ${i}` }));
    expect(placeholderHashes(many).has('Loja\u0000h')).toBe(true);
    const variants = Array.from({ length: 20 }, (_, i) => ({ store: 'Loja', hash: 'v', title: `Soquete Estriado ${10 + i}mm` }));
    expect(placeholderHashes(variants).size).toBe(0);
  });
  it('network errors never mark a feed row', async () => {
    const row: Record<string, string | undefined> = { aw_image_url: 'https://x.com/a.jpg', merchant_name: 'Loja' };
    const r = await markMissingFeedPhotos([row], { fetchImpl: async () => { throw new Error('down'); } });
    expect(r.missing).toBe(0);
    expect(row['page_image_url']).toBeUndefined();
  });
  it('a feed row whose only photo redirects to noimage.gif is stored without photo', async () => {
    const row: Record<string, string | undefined> = { aw_image_url: 'https://images2.productserve.com/?x=1', merchant_name: 'Loja' };
    const fetchImpl = async () => Object.assign(new Response(new Uint8Array([0x47, 0x49, 0x46, 0, 0, 0, 70, 0, 70, 0]), { headers: { 'content-type': 'image/gif' } }), {}) as Response;
    Object.defineProperty(Response.prototype, 'url', { configurable: true, get() { return 'https://images2.productserve.com/noimage.gif'; } });
    const r = await markMissingFeedPhotos([row], { fetchImpl });
    expect(r.missing).toBe(1);
    expect(row['page_image_url']).toBe('');
  });
});
