/**
 * Mercado Livre EAN offer pilot sync. Runs in bounded slices (scheduled every 5 minutes; every product is
 * written as soon as it is done and claims expire after 10 minutes, so a cut-short run loses nothing): first a resumable roster step reads visible Celulares/Eletrônicos products
 * with a valid EAN from the search index, then refresh steps claim due products, match the EAN in the ML
 * catalog, read the catalog's listings and seller reputation, and store the three cheapest qualifying offers.
 * Own pacing of 20 calls/second, growing waits on HTTP 429 (inside a run and across runs), admin switch.
 */
import { getMeliToken } from './search-offers.functions';
import { getAlgoliaIndexingConfig } from './algolia-indexing.server';
import { ML_PILOT_CONFIG, ML_PILOT_DEPARTMENTS, gtinCandidates, newOffers, selectPilotOffers, validGtin, type MlCatalogItem, type MlSeller } from './ml-pilot';

const API = 'https://api.mercadolibre.com';
const VISIBLE_FILTER = 'price > 0 AND NOT status:"unavailable" AND NOT quality_status:"rejected" AND NOT site_hidden:true AND NOT price_review_status:"pending" AND NOT image_missing:true AND NOT medicine:true';
const ROSTER_FILTER = `(${ML_PILOT_DEPARTMENTS.map(d => `department:"${d}"`).join(' OR ')}) AND ${VISIBLE_FILTER}`;
const HOUR = 3_600_000;

type Counters = { search_calls: number; items_calls: number; user_calls: number; rate_limited: number; products: number; matched: number; offers: number };
class RateLimited extends Error {}

// Own pacing: at most one request start every 50 ms (20/s) per worker process.
let nextSlot = 0;
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
async function takeSlot() {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + Math.ceil(1000 / ML_PILOT_CONFIG.callsPerSecond);
  if (at > now) await sleep(at - now);
}

async function mlGet(path: string, token: string, kind: 'search_calls' | 'items_calls' | 'user_calls', counters: Counters, deadline: number) {
  for (let attempt = 0; ; attempt += 1) {
    await takeSlot();
    counters[kind] += 1;
    const response = await fetch(API + path, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
    if (response.status !== 429) return { status: response.status, body: response.ok ? await response.json() as unknown : null };
    counters.rate_limited += 1;
    await response.body?.cancel();
    const retryAfter = Number(response.headers.get('retry-after'));
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 500 * 2 ** attempt;
    if (attempt >= 3 || Date.now() + wait > deadline) throw new RateLimited('429');
    await sleep(wait);
  }
}

async function admin() {
  return (await import('@/integrations/supabase/client.server')).supabaseAdmin;
}

type Settings = { enabled: boolean; backoff_until: string | null; backoff_level: number; roster_refreshed_at: string | null; roster_cursor: string | null; roster_started_at: string | null };

async function recordRun(kind: 'roster' | 'refresh' | 'skipped', started: number, counters: Counters, note: string | null) {
  const db = await admin();
  await db.from('ml_pilot_runs').insert({ kind, started_at: new Date(started).toISOString(), finished_at: new Date().toISOString(), ...counters, note });
}

/** One roster page: upsert visible pilot products; at the end, deactivate products that left the scope. */
async function rosterStep(settings: Settings) {
  const db = await admin();
  const { client, indexName } = getAlgoliaIndexingConfig();
  const startedAt = settings.roster_started_at ?? new Date().toISOString();
  const page = await client.browse<Record<string, unknown>>({ indexName, browseParams: {
    ...(settings.roster_cursor ? { cursor: settings.roster_cursor } : { query: '', filters: ROSTER_FILTER, hitsPerPage: 1000,
      attributesToRetrieve: ['objectID', 'gtin', 'department', 'source', 'title', 'itemId'] }),
  } });
  const rows = page.hits.flatMap(hit => {
    const gtin = validGtin(hit['gtin']);
    const department = String(hit['department'] ?? '');
    if (!gtin || !(ML_PILOT_DEPARTMENTS as readonly string[]).includes(department)) return [];
    return [{ object_id: hit.objectID, gtin, department, source: String(hit['source'] ?? 'desconhecida'), title: String(hit['title'] ?? '').slice(0, 300),
      our_item_id: hit['source'] === 'mercadolivre' && typeof hit['itemId'] === 'string' ? hit['itemId'] : null, roster_seen_at: startedAt, active: true }];
  });
  if (rows.length) {
    // A changed EAN restarts matching; untouched rows keep their match and schedule.
    const { data: existing } = await db.from('ml_pilot_products').select('object_id,gtin').in('object_id', rows.map(row => row.object_id));
    const known = new Map((existing ?? []).map(row => [row.object_id, row.gtin]));
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500).map(row => known.has(row.object_id) && known.get(row.object_id) === row.gtin ? row
        : { ...row, match_status: 'pending', catalog_product_id: null, next_check_at: new Date().toISOString() });
      const { error } = await db.from('ml_pilot_products').upsert(chunk, { onConflict: 'object_id' });
      if (error) throw new Error(`roster upsert: ${error.message}`);
    }
  }
  const done = !page.cursor;
  if (done) {
    await db.from('ml_pilot_products').update({ active: false, updated_at: new Date().toISOString() }).eq('active', true).lt('roster_seen_at', startedAt);
    await db.from('ml_pilot_products').update({ active: false, updated_at: new Date().toISOString() }).eq('active', true).is('roster_seen_at', null);
  }
  await db.from('ml_pilot_settings').update(done
    ? { roster_cursor: null, roster_started_at: null, roster_refreshed_at: startedAt }
    : { roster_cursor: page.cursor ?? null, roster_started_at: startedAt }).eq('singleton', true);
  return { rows: rows.length, done };
}

type Claimed = { object_id: string; gtin: string; catalog_product_id: string | null; match_status: string; our_item_id: string | null; last_checked_at: string | null };

async function processProduct(product: Claimed, token: string, counters: Counters, deadline: number) {
  const db = await admin();
  const later = (ms: number) => new Date(Date.now() + ms).toISOString();
  const finish = (args: { catalog: string | null; status: string; next: string; error: string | null; replace: boolean; offers?: unknown[] }) =>
    db.rpc('finish_ml_pilot_product', { _object_id: product.object_id, _catalog_product_id: args.catalog as string, _match_status: args.status,
      _next_check_at: args.next, _error: args.error as string, _replace: args.replace, _offers: (args.offers ?? []) as never });
  counters.products += 1;

  let catalog = product.match_status === 'matched' ? product.catalog_product_id : null;
  if (!catalog) {
    for (const candidate of gtinCandidates(product.gtin)) {
      const res = await mlGet(`/products/search?status=active&site_id=MLB&product_identifier=${candidate}`, token, 'search_calls', counters, deadline);
      if (res.status !== 200) { await finish({ catalog: null, status: 'error', next: later(ML_PILOT_CONFIG.errorRetryMinutes * 60000), error: `busca HTTP ${res.status}`, replace: false }); return; }
      const results = (res.body as { results?: Array<{ id?: string; status?: string }> }).results ?? [];
      const hit = results.find(result => result.id && (result.status ?? 'active') === 'active');
      if (hit?.id) { catalog = hit.id; break; }
    }
    if (!catalog) { await finish({ catalog: null, status: 'no_match', next: later(ML_PILOT_CONFIG.noMatchRetryDays * 24 * HOUR), error: null, replace: true }); return; }
  }
  counters.matched += 1;

  const res = await mlGet(`/products/${encodeURIComponent(catalog)}/items?limit=50`, token, 'items_calls', counters, deadline);
  if (res.status === 404) { await finish({ catalog, status: 'matched', next: later(ML_PILOT_CONFIG.refreshHours * HOUR), error: 'catálogo sem anúncios ativos', replace: true }); return; }
  if (res.status !== 200) { await finish({ catalog, status: 'matched', next: later(ML_PILOT_CONFIG.errorRetryMinutes * 60000), error: `anúncios HTTP ${res.status}`, replace: false }); return; }
  const items = ((res.body as { results?: MlCatalogItem[] }).results ?? []);

  // Seller reputation: cache for one refresh window, batch lookups of up to 20 sellers.
  const sellerIds = [...new Set(newOffers(items).map(item => item.seller_id))];
  const sellers = new Map<number, MlSeller>();
  if (sellerIds.length) {
    const { data: cached } = await db.from('ml_pilot_sellers').select('seller_id,nickname,level_id,power_seller_status,sales,checked_at').in('seller_id', sellerIds)
      .gte('checked_at', new Date(Date.now() - ML_PILOT_CONFIG.refreshHours * HOUR).toISOString());
    for (const row of cached ?? []) sellers.set(Number(row.seller_id), { ...row, seller_id: Number(row.seller_id) });
    const missing = sellerIds.filter(id => !sellers.has(id));
    for (let i = 0; i < missing.length; i += 20) {
      const users = await mlGet(`/users?ids=${missing.slice(i, i + 20).join(',')}`, token, 'user_calls', counters, deadline);
      if (users.status !== 200) continue;
      const fresh = ((users.body as Array<{ code: number; body?: { id: number; nickname?: string; seller_reputation?: { level_id?: string | null; power_seller_status?: string | null; transactions?: { completed?: number | null } | null } } }>) ?? [])
        .flatMap(entry => entry.code === 200 && entry.body ? [{ seller_id: entry.body.id, nickname: entry.body.nickname ?? `Vendedor ${entry.body.id}`,
          level_id: entry.body.seller_reputation?.level_id ?? null, power_seller_status: entry.body.seller_reputation?.power_seller_status ?? null,
          sales: entry.body.seller_reputation?.transactions?.completed ?? null }] : []);
      for (const seller of fresh) sellers.set(seller.seller_id, seller);
      if (fresh.length) await db.from('ml_pilot_sellers').upsert(fresh.map(seller => ({ ...seller, checked_at: new Date().toISOString() })), { onConflict: 'seller_id' });
    }
  }
  const offers = selectPilotOffers(catalog, items, sellers, product.our_item_id);
  counters.offers += offers.length;
  await finish({ catalog, status: 'matched', next: later(ML_PILOT_CONFIG.refreshHours * HOUR), error: null, replace: true, offers });
}

/** One slice of work. budgetMs bounds the run; the schedule calls it every 5 minutes with 40 s. */
export async function runMlPilot(options: { budgetMs?: number; concurrency?: number } = {}) {
  const started = Date.now();
  const deadline = started + (options.budgetMs ?? 3000);
  const counters: Counters = { search_calls: 0, items_calls: 0, user_calls: 0, rate_limited: 0, products: 0, matched: 0, offers: 0 };
  const db = await admin();
  const { data: settings, error } = await db.from('ml_pilot_settings').select('*').eq('singleton', true).single();
  if (error || !settings) throw new Error('Configuração do piloto indisponível.');
  if (!settings.enabled) return { kind: 'skipped' as const, note: 'desligado', ...counters };
  if (settings.backoff_until && Date.parse(settings.backoff_until) > Date.now()) return { kind: 'skipped' as const, note: 'aguardando após 429', ...counters };

  if (!settings.roster_refreshed_at || Date.now() - Date.parse(settings.roster_refreshed_at) > ML_PILOT_CONFIG.refreshHours * HOUR || settings.roster_cursor) {
    // Resumable roster: one index page per step, continuing from the saved cursor until done or out of time.
    let current: Settings = settings, rows = 0, done = false;
    while (!done && Date.now() < deadline - 1500) {
      const step = await rosterStep(current);
      rows += step.rows; done = step.done;
      const { data: next } = await db.from('ml_pilot_settings').select('*').eq('singleton', true).single();
      if (next) current = next;
    }
    const note = `lista: ${rows} produtos${done ? ' (concluída)' : ''}`;
    await recordRun('roster', started, counters, note);
    if (!done || Date.now() > deadline - 1500) return { kind: 'roster' as const, note, ...counters };
  }

  const token = await getMeliToken();
  if (!token) throw new Error('Credenciais do Mercado Livre ausentes.');
  const concurrency = options.concurrency ?? 5;
  let rateLimited = false;
  const queue: Claimed[] = [];
  const claim = async () => {
    const { data } = await db.rpc('claim_ml_pilot_products', { _limit: concurrency * 4 });
    queue.push(...((data ?? []) as Claimed[]));
  };
  await claim();
  const worker = async () => {
    // Leave ~600 ms for the last product's writes before the deadline.
    while (!rateLimited && Date.now() < deadline - 600) {
      if (!queue.length) { if (options.budgetMs && options.budgetMs > 10_000) await claim(); if (!queue.length) return; }
      const product = queue.shift()!;
      try { await processProduct(product, token, counters, deadline); }
      catch (e) {
        if (e instanceof RateLimited) { rateLimited = true; return; }
        await db.rpc('finish_ml_pilot_product', { _object_id: product.object_id, _catalog_product_id: product.catalog_product_id as string, _match_status: product.match_status,
          _next_check_at: new Date(Date.now() + ML_PILOT_CONFIG.errorRetryMinutes * 60000).toISOString(), _error: 'falha temporária', _replace: false, _offers: [] as never });
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  // Unprocessed claims go back to the queue right away.
  if (queue.length) await db.from('ml_pilot_products').update({ next_check_at: new Date().toISOString() }).in('object_id', queue.map(item => item.object_id));
  // Growing wait across runs after 429: 1, 2, 4 … up to 60 minutes; a clean run resets it.
  const level = rateLimited ? settings.backoff_level + 1 : 0;
  if (rateLimited || settings.backoff_level) {
    await db.from('ml_pilot_settings').update({ backoff_level: level, backoff_until: rateLimited ? new Date(Date.now() + Math.min(60, 2 ** (level - 1)) * 60000).toISOString() : null }).eq('singleton', true);
  }
  const note = rateLimited ? `429: pausa de ${Math.min(60, 2 ** (level - 1))} min` : null;
  if (counters.products || rateLimited) await recordRun('refresh', started, counters, note);
  return { kind: 'refresh' as const, note, ...counters };
}
