import { describe, expect, it } from 'vitest';
import { extraPagePhotos, readPagePhotos, robotsAllows, robotsRules } from '../../scripts/awin-page-gallery.mjs';
import { photoKey } from '../../scripts/photo-key.mjs';

const LEGO_ROBOTS = `User-agent: *\n\nDisallow: /account/*\nDisallow: /busca/*\nDisallow: /*?PS*\nDisallow: /*?O=*\nAllow: /*map=*`;

describe('robots.txt', () => {
  it('allows LEGO product pages and refuses the paths LEGO disallows', () => {
    const rules = robotsRules(LEGO_ROBOTS);
    expect(robotsAllows(rules, 'https://www.lego.com.br/lego-harry-potter-o-castelo-de-hogwarts/p?idsku=2001962')).toBe(true);
    expect(robotsAllows(rules, 'https://www.lego.com.br/busca/castelo')).toBe(false);
    expect(robotsAllows(rules, 'https://www.lego.com.br/x?PS=20')).toBe(false);
  });
  it('uses our own group when the store names our crawler', () => {
    const rules = robotsRules('User-agent: *\nAllow: /\n\nUser-agent: CompareECompreBot\nDisallow: /');
    expect(robotsAllows(rules, 'https://loja.com/produto/p')).toBe(false);
  });
});

const page = (images: string[]) => `<html><script type="application/ld+json">{"@type":"Product","image":"${images[0]}"}</script>
<template data-type="json" data-varname="__STATE__"><script>${JSON.stringify({
  'Product:castelo': { items: [{ id: 'Product:castelo.items.0' }, { id: 'Product:castelo.items.1' }] },
  'Product:castelo.items.0': { itemId: '1', images: [{ id: 'Image:9' }] },
  'Product:castelo.items.1': { itemId: '2', images: images.map((_, i) => ({ id: `Image:${i}` })) },
  ...Object.fromEntries(images.map((url, i) => [`Image:${i}`, { imageUrl: url }])),
  'Image:9': { imageUrl: 'https://legobrasil.vtexassets.com/arquivos/ids/999/outro-sku.jpg' },
})}</script></template></html>`;

describe('store page photos', () => {
  const images = [
    'https://legobrasil.vtexassets.com/arquivos/ids/170103/71043_prod.jpg?v=1',
    'https://legobrasil.vtexassets.com/arquivos/ids/170104/71043_side.jpg?v=1',
    'https://legobrasil.vtexassets.com/arquivos/ids/170105/71043_front.jpg?v=1',
  ];
  it('treats one VTEX photo at another size or host as the same photo', () => {
    expect(photoKey('https://legobrasil.vteximg.com.br/arquivos/ids/170103_2')).toBe(photoKey(images[0]!));
    expect(photoKey('https://legobrasil.vtexassets.com/arquivos/ids/170103-1000-auto?v=2')).toBe(photoKey(images[0]!));
  });
  it('adds only the linked SKU photos the feed does not already have', () => {
    expect(extraPagePhotos(page(images), 'https://www.lego.com.br/castelo/p?idsku=2', ['https://legobrasil.vteximg.com.br/arquivos/ids/170103_2']))
      .toEqual([images[1], images[2]]);
  });
  it('keeps only the feed photo when the store blocks the page or a photo does not load', async () => {
    const blocked = await readPagePhotos('https://www.adidas.com.br/x.html', [], { fetchImpl: async () => new Response('no', { status: 403 }) });
    expect(blocked).toEqual({ status: 'blocked', images: [], unverified: 0 });
    const html = page(images);
    const result = await readPagePhotos('https://www.lego.com.br/castelo/p?idsku=2', ['https://legobrasil.vteximg.com.br/arquivos/ids/170103_2'], {
      fetchImpl: async () => new Response(html, { status: 200, headers: { 'content-type': 'text/html' } }),
      checkImage: async url => url !== images[2],
    });
    expect(result).toEqual({ status: 'ok', images: [images[1]], unverified: 0 });
  });
  it('keeps a listed photo unverified when the photo server rate-limits (429), so the browser decides', async () => {
    const html = page(images);
    const result = await readPagePhotos('https://www.lego.com.br/castelo/p?idsku=2', [], {
      fetchImpl: async () => new Response(html, { status: 200, headers: { 'content-type': 'text/html' } }),
      checkImage: async url => (url === images[1] ? null : true),
    });
    expect(result).toEqual({ status: 'ok', images, unverified: 1 });
  });
});
