import { createClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/integrations/supabase/types';
import { toCatalogRequest, toCatalogResponse, type CatalogRequest, type CatalogResponse } from './catalog-filter';

/** Requests per database call: small groups run side by side, so no single call adds up to the database time limit. */
const CHUNK = 3;

function publicClient() {
  const url = process.env['SUPABASE_URL'], key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error('A busca não está configurada.');
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } },
  });
}

/** Runs already-translated requests in the database search function, keeping their order. */
export async function runCatalogRequests<T>(requests: CatalogRequest[], options: { privileged?: boolean } = {}): Promise<Array<CatalogResponse<T>>> {
  if (!requests.length) return [];
  const db = options.privileged ? (await import('@/integrations/supabase/client.server')).supabaseAdmin : publicClient();
  const chunks: CatalogRequest[][] = [];
  for (let i = 0; i < requests.length; i += CHUNK) chunks.push(requests.slice(i, i + CHUNK));
  const execute = async (chunk: CatalogRequest[]) => {
    const started = Date.now();
    const call = () => db.rpc('catalog_search_multi', { _requests: chunk as unknown as Json, _fresh: options.privileged === true });
    let { data, error } = await call();
    // A reading that hit the database time limit is tried once more: the first attempt leaves its data in memory.
    if (error?.code === '57014') ({ data, error } = await call());
    const elapsed = Date.now() - started;
    // Slow or failed database searches are logged with their shape (never visitor data) so they can be tuned.
    if (error || elapsed > 1500) console.warn('Catalog search slow', elapsed, JSON.stringify(chunk.map(r => ({ q: r.q, limit: r.limit, facets: r.facets, counts: r.counts?.length, where: JSON.stringify(r.where).slice(0, 160) }))).slice(0, 900));
    if (error) {
      (await import('node:fs')).writeFileSync('/tmp/w/slow.json', JSON.stringify(chunk)); // TEMP-DEBUG
      console.error('Catalog search failed', error.code, error.message);
      throw new Error('Não foi possível carregar os produtos.');
    }
    return Array.isArray(data) ? data : [];
  };
  // At most two database calls at a time: more only compete with each other on a small database.
  const answers: unknown[][] = new Array(chunks.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(2, chunks.length) }, async () => {
    for (let index = next++; index < chunks.length; index = next++) answers[index] = await execute(chunks[index]!);
  }));
  return answers.flat().map(raw => toCatalogResponse<T>(raw));
}

/** Same call the listings made to the previous search engine: `{ requests }` in, `{ results }` out. */
export async function runCatalogSearch<T>(requests: Array<Record<string, unknown>>, options: { privileged?: boolean } = {}) {
  return { results: await runCatalogRequests<T>(requests.map(toCatalogRequest), options) };
}
