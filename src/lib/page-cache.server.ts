import { Buffer } from 'node:buffer';
import { cacheState, hasSession, isPrivatePath, pageCacheKey, PAGE_MAX_BYTES, PRIVATE_CACHE_CONTROL, PUBLIC_CACHE_CONTROL, storable } from './page-cache';

declare const __BUILD_ID__: string | undefined;
// A copy made by one build is never served by another: its scripts and styles would no longer exist.
const build = () => (typeof __BUILD_ID__ === 'string' && __BUILD_ID__ ? __BUILD_ID__ : 'dev');

type Waiter = { waitUntil?: (promise: Promise<unknown>) => void } | null | undefined;
const background = (ctx: unknown, work: Promise<unknown>) => {
  const safe = work.catch(error => console.error('Page copy failed', error instanceof Error ? error.message : error));
  const waiter = ctx as Waiter;
  if (waiter && typeof waiter.waitUntil === 'function') waiter.waitUntil(safe);
};

// The page stream carries characters a database text column refuses (NUL), so copies are kept as base64 text.
const encode = (html: string) => Buffer.from(html, 'utf8').toString('base64');
const decode = (stored: string) => Buffer.from(stored, 'base64').toString('utf8');

async function table() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin.from('page_html_cache');
}

async function readPage(key: string) {
  const { data, error } = await (await table()).select('html,stored_at').eq('key', key).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function writePage(key: string, html: string) {
  if (!html || html.length > PAGE_MAX_BYTES) return;
  const { error } = await (await table()).upsert({ key, html: encode(html), stored_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw new Error(error.message);
  // Old copies (other builds, pages nobody opens) are cleared now and then, in the same write path.
  if (Math.random() < 0.05) await (await table()).delete().lt('stored_at', new Date(Date.now() - 86_400_000).toISOString());
}

const withCacheControl = (response: Response, value: string, state?: string) => {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', value);
  if (state) headers.set('X-Page-Cache', state);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

/**
 * Serves public pages from a short-lived copy kept in the database (never in server memory): 5 minutes fresh, then up to
 * one hour served while a new copy is made in the background. Admin, sign-in and session requests are always rendered and marked private.
 */
export async function servePage(request: Request, ctx: unknown, render: () => Promise<Response>): Promise<Response> {
  const url = new URL(request.url);
  const key = import.meta.env.DEV ? null : pageCacheKey(request.method, request.url, request.headers, build());
  if (!key) {
    const response = await render();
    const html = (response.headers.get('content-type') ?? '').includes('text/html');
    return html && (isPrivatePath(url.pathname) || hasSession(request.headers)) ? withCacheControl(response, PRIVATE_CACHE_CONTROL) : response;
  }

  const store = async () => {
    const response = await render();
    if (storable(response.status, response.headers)) await writePage(key, await response.text());
  };
  try {
    const entry = await readPage(key);
    const state = entry ? cacheState(Date.parse(entry.stored_at), Date.now()) : 'miss';
    if (entry && state !== 'miss') {
      if (state === 'stale') background(ctx, store());
      return new Response(decode(entry.html), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': PUBLIC_CACHE_CONTROL, 'X-Page-Cache': state } });
    }
  } catch (error) {
    // The copy is only a shortcut: any failure reading it falls back to rendering the page.
    console.error('Page copy unavailable', error instanceof Error ? error.message : error);
  }

  const response = await render();
  if (!storable(response.status, response.headers)) return response;
  const copy = response.clone();
  background(ctx, copy.text().then(html => writePage(key, html)));
  return withCacheControl(response, PUBLIC_CACHE_CONTROL, 'miss');
}
