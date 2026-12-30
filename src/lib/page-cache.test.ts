import { describe, expect, it } from 'vitest';
import { cacheState, hasSession, isInternalPath, pageCacheKey, PUBLIC_CACHE_CONTROL, storable } from './page-cache';
import { waitUntilOf } from './page-cache.server';

const key = (path: string, headers: Record<string, string> = {}, method = 'GET') => pageCacheKey(method, `https://compareecompre.com${path}`, new Headers(headers), 'b1');

describe('public page copies', () => {
  it('copies the public pages the owner listed', () => {
    for (const path of ['/', '/categoria/celulares', '/categoria/moda/tenis', '/blog', '/blog/como-escolher-geladeira', '/quedas-de-preco', '/ofertas', '/sobre-nos', '/termos-de-uso', '/politica-de-privacidade'])
      expect(key(path)).toBe(`b1:${path}`);
    expect(key('/categoria/moda?pagina=2')).toBe('b1:/categoria/moda?pagina=2');
  });
  it('never copies admin, sign-in, previews or other areas', () => {
    for (const path of ['/admin', '/admin/comentarios', '/auth', '/auth-callback', '/blog-preview/x', '/alerta/confirmar', '/produto/abc', '/busca', '/api/public/hooks/telegram'])
      expect(key(path)).toBeNull();
  });
  it('never copies a request that carries a session', () => {
    expect(key('/', { cookie: 'sb-abc-auth-token=xyz' })).toBeNull();
    expect(key('/', { authorization: 'Bearer x' })).toBeNull();
    expect(hasSession(new Headers({ cookie: '_ga=1; cec_consent=v2' }))).toBe(false);
    expect(key('/', { cookie: '_ga=1; cec_consent=v2' })).toBe('b1:/');
  });
  it('never copies searches, filters or writes', () => {
    expect(key('/blog?q=tv')).toBeNull();
    expect(key('/ofertas?q=geladeira')).toBeNull();
    expect(key('/categoria/moda?marca=Nike&pagina=2')).toBeNull();
    expect(key('/categoria/moda?pagina=1')).toBeNull();
    expect(key('/', {}, 'POST')).toBeNull();
  });
  it('serves a copy for 5 minutes, renews it in the background for one more hour, then renders again', () => {
    const t = Date.parse('2026-12-18T10:00:00Z');
    expect(cacheState(t, t + 299_000)).toBe('fresh');
    expect(cacheState(t, t + 301_000)).toBe('stale');
    expect(cacheState(t, t + 3_899_000)).toBe('stale');
    expect(cacheState(t, t + 3_901_000)).toBe('miss');
    expect(PUBLIC_CACHE_CONTROL).toBe('public, max-age=0, s-maxage=300, stale-while-revalidate=3600');
  });
  it('stores only complete public pages', () => {
    const html = { 'content-type': 'text/html; charset=utf-8' };
    expect(storable(200, new Headers(html))).toBe(true);
    expect(storable(404, new Headers(html))).toBe(false);
    expect(storable(200, new Headers({ ...html, 'set-cookie': 'a=1' }))).toBe(false);
    expect(storable(200, new Headers({ ...html, 'cache-control': 'private, no-store' }))).toBe(false);
    expect(storable(200, new Headers({ 'content-type': 'application/json' }))).toBe(false);
  });
  it('finds the published server\'s "keep working after the answer" hook on the request, where the hosting adapter puts it', () => {
    const calls: string[] = [];
    const onRequest = { waitUntil: () => { calls.push('request'); } };
    waitUntilOf(onRequest, undefined)?.(Promise.resolve());
    waitUntilOf({ runtime: { cloudflare: { context: { waitUntil: () => { calls.push('context'); } } } } }, undefined)?.(Promise.resolve());
    waitUntilOf({}, { waitUntil: () => { calls.push('argument'); } })?.(Promise.resolve());
    expect(calls).toEqual(['request', 'context', 'argument']);
    expect(waitUntilOf({}, undefined)).toBeNull();
  });
  it('marks admin and article previews as internal', () => {
    for (const path of ['/admin', '/admin/comentarios', '/blog-preview/abc']) expect(isInternalPath(path)).toBe(true);
    for (const path of ['/', '/blog', '/administrar', '/auth']) expect(isInternalPath(path)).toBe(false);
  });
});
