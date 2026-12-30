import { describe, expect, it } from 'vitest';
import { photoVerdict, placeholderHashes, markMissingFeedPhotos, usablePhotos, photoSource } from '../../scripts/image-probe.mjs';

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
  it('a placeholder main photo gives way to the first valid extra photo and leaves the gallery', () => {
    const state: Record<string, 'ok' | 'bad' | 'unverified'> = { main: 'bad', b: 'unverified', c: 'ok', d: 'bad' };
    expect(usablePhotos(['main', 'b', 'c', 'd'], url => state[url] ?? 'bad')).toEqual(['c', 'b']);
  });
  it('a product is without photo only when no image is valid', () => {
    expect(usablePhotos(['main', 'd'], () => 'bad')).toEqual([]);
  });
  it('the import rewrites the feed row: valid extra photo first, placeholder removed', async () => {
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0, 0, 0, 70, 0, 70, 0]);
    const png = new Uint8Array(24); png.set([0x89, 0x50, 0x4e, 0x47]); png[18] = 3; png[22] = 3; // 768 x 768
    const row: Record<string, string | undefined> = { aw_image_url: 'https://proxy.example/?p=1', merchant_image_url: 'https://shop.example/empty.gif', alternate_image: 'https://shop.example/2.png', alternate_image_two: 'https://shop.example/refused.jpg', merchant_name: 'Loja' };
    const fetchImpl = async (url: string) => {
      const res = url.includes('refused') ? new Response('no', { status: 403, headers: { 'content-type': 'text/html' } })
        : url.endsWith('.png') ? new Response(png, { headers: { 'content-type': 'image/png' } }) : new Response(gif, { headers: { 'content-type': 'image/gif' } });
      Object.defineProperty(res, 'url', { value: url });
      return res;
    };
    const r = await markMissingFeedPhotos([row], { fetchImpl });
    expect(r).toMatchObject({ missing: 0, reordered: 1 });
    expect(row['aw_image_url']).toBe('https://shop.example/2.png');
    expect(row['merchant_image_url']).toBe('https://shop.example/refused.jpg');
    expect(row['alternate_image']).toBeUndefined();
    expect(row['page_image_url']).toBeUndefined();
  });
  it('a proxy copy and the store file it copies are the same photo', () => {
    expect(photoSource('https://images2.productserve.com/?w=200&url=ssl%3Ashop.example%2Fa%2Fbox.jpg%3Fv%3D1&feedId=1')).toBe(photoSource('https://shop.example/a/box.jpg?v=2'));
  });
});
