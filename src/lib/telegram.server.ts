import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { searchPublicProducts } from './public-product-search';
import { relatedOffer } from './related-products';
import { storeDisplayName } from './store-pages';
import { departmentLabel } from './departments';
import { buildCaption, checkSend, mlSellerLabel, postLink, saoPauloParts, SITE_URL, storeBlocked, TELEGRAM_CHANNEL, type SentPost, type TelegramRules, type TelegramSource } from './telegram-posts';

type Db = SupabaseClient<Database>;
type Post = Database['public']['Tables']['telegram_posts']['Row'];
type Settings = Database['public']['Tables']['telegram_settings']['Row'];
const DRAFTS_PER_SOURCE = 10;
const DRAFTS_PER_STORE = 3;
/** Same ceiling as /quedas-de-preco: a gap above 70% almost always means a different product or a listing error. */
const MAX_GAP_PERCENT = 70;
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function telegramLog(db: Db, level: 'info' | 'warning' | 'error', message: string, postId?: string | null) {
  await db.from('telegram_log').insert({ level, message: message.slice(0, 1000), post_id: postId ?? null });
}

type TelegramResult<T> = { ok: true; result: T } | { ok: false; status: number; description: string };

/** Bot API call; the token stays in this function and is never logged. Waits and retries on 429 (up to 3 tries). */
export async function telegramApi<T = unknown>(db: Db, method: string, body: Record<string, unknown>): Promise<TelegramResult<T>> {
  const token = process.env['TELEGRAM_BOT_TOKEN'];
  if (!token) return { ok: false, status: 0, description: 'O token do robô do Telegram não está configurado.' };
  for (let attempt = 1; ; attempt++) {
    let response: Response;
    try {
      response = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch {
      return { ok: false, status: 0, description: 'Não foi possível falar com o Telegram (rede).' };
    }
    const json = await response.json().catch(() => null) as { ok?: boolean; result?: T; description?: string; parameters?: { retry_after?: number } } | null;
    if (json?.ok) return { ok: true, result: json.result as T };
    const description = (json?.description ?? `HTTP ${response.status}`).replaceAll(token, '[token]');
    if (response.status === 429 && attempt < 3) {
      const wait = Math.min(30, Math.max(1, json?.parameters?.retry_after ?? 2));
      await telegramLog(db, 'warning', `Telegram pediu para esperar ${wait}s (429) em ${method}; tentativa ${attempt + 1} de 3.`);
      await sleep(wait * 1000 + 250);
      continue;
    }
    return { ok: false, status: response.status, description };
  }
}

export async function readSettings(db: Db): Promise<Settings> {
  const { data, error } = await db.from('telegram_settings').select('*').eq('singleton', true).single();
  if (error || !data) throw new Error('Configuração do Telegram indisponível.');
  return data;
}

const rulesOf = (s: Settings): TelegramRules => ({ max_per_day: s.max_per_day, min_interval_minutes: s.min_interval_minutes, window_start_hour: s.window_start_hour, window_end_hour: s.window_end_hour,
  max_per_store: s.max_per_store, max_per_department: s.max_per_department, repeat_days: s.repeat_days, repeat_min_drop_percent: Number(s.repeat_min_drop_percent),
  cancel_on_price_change: s.cancel_on_price_change, blocked_stores: s.blocked_stores });

async function sentPosts(db: Db, days: number): Promise<SentPost[]> {
  const since = new Date(Date.now() - Math.max(days, 2) * 86_400_000).toISOString();
  const { data, error } = await db.from('telegram_posts').select('object_id,store,department,sent_at,sent_price').not('sent_at', 'is', null).gte('sent_at', since).limit(2000);
  if (error) throw new Error('Não foi possível ler os posts enviados.');
  return (data ?? []).map(r => ({ ...r, sent_at: r.sent_at!, sent_price: r.sent_price === null ? null : Number(r.sent_price) }));
}

/** Current visible catalog entries (available, approved, not hidden) by id. */
async function catalogHits(ids: string[]) {
  const out = new Map<string, ReturnType<typeof relatedOffer>>();
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    if (!chunk.length) continue;
    const result = await searchPublicProducts({ filters: `(${chunk.map(id => `objectID:${JSON.stringify(id)}`).join(' OR ')})`, limit: 100 });
    for (const hit of result.hits) out.set(hit.objectID, relatedOffer(hit));
  }
  return out;
}

async function currentMlOffer(db: Db, objectId: string) {
  const { data } = await db.rpc('ml_pilot_public_offers', { _object_id: objectId });
  const best = (data ?? [])[0];
  return best ? { price: Number(best.price), seller: best } : null;
}

const absolute = (url: string | null) => !url ? null : url.startsWith('http') ? url : `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`;

/** Create "Rascunho" posts from the three sources; duplicates and blocked stores are skipped. */
export async function generateDrafts(db: Db) {
  const settings = await readSettings(db);
  const rules = rulesOf(settings);
  const now = new Date();
  const sent = await sentPosts(db, settings.repeat_days);
  const { data: open } = await db.from('telegram_posts').select('object_id,blog_post_id').in('status', ['rascunho', 'aprovado']).limit(2000);
  const openObjects = new Set((open ?? []).map(r => r.object_id).filter(Boolean));
  const created: Record<TelegramSource, number> = { quedas: 0, mercadolivre: 0, blog: 0 };
  const insert = async (row: Omit<Database['public']['Tables']['telegram_posts']['Insert'], 'caption' | 'id'>, caption: (id: string) => string, source: TelegramSource) => {
    const id = crypto.randomUUID();
    const { data, error } = await db.from('telegram_posts').upsert({ ...row, id, caption: caption(id) }, { onConflict: 'dedupe_key', ignoreDuplicates: true }).select('id');
    if (error) { await telegramLog(db, 'error', `Falha ao criar rascunho (${source}): ${error.message}`); return; }
    if (data?.length) { created[source]++; if (row.object_id) openObjects.add(row.object_id); }
  };
  // A product already posted recently only becomes a draft again when the repeat rule would let it through.
  const repeatBlocked = (objectId: string, price: number) => {
    const check = checkSend({ post: { source: 'quedas', object_id: objectId, store: null, department: null, price }, rules: { ...rules, window_start_hour: 0, window_end_hour: 24, max_per_day: 1e6, min_interval_minutes: 0 }, now, sent, current: { available: true, price } });
    return !check.ok;
  };

  // 1. Price drops: the same rule as /quedas-de-preco, from the configured minimum.
  try {
    const { loadPriceDrops } = await import('./price-drops.server');
    const drops = (await loadPriceDrops()).filter(d => d.dropPercent >= Number(settings.min_drop_percent)).sort((a, b) => b.dropPercent - a.dropPercent);
    const perStore = new Map<string, number>();
    for (const drop of drops) {
      if (created.quedas >= DRAFTS_PER_SOURCE) break;
      const store = storeDisplayName(drop.store);
      // At most three new drafts per store per run, so one big catalog cannot fill the queue.
      if ((perStore.get(store) ?? 0) >= DRAFTS_PER_STORE) continue;
      if (openObjects.has(drop.id) || storeBlocked(store, rules.blocked_stores) || repeatBlocked(drop.id, drop.currentPrice)) continue;
      perStore.set(store, (perStore.get(store) ?? 0) + 1);
      const path = `/produto/${drop.id}`;
      await insert({ source: 'quedas', dedupe_key: `quedas:${drop.id}:${drop.currentPrice}`, object_id: drop.id, title: drop.title, store, department: drop.category ? departmentLabel(drop.category) : null, image_url: drop.imageUrl, page_path: path,
        price: drop.currentPrice, previous_price: drop.previousPrice, percent: drop.dropPercent, price_seen_at: now.toISOString(), details: { changedAt: drop.changedAt } },
        id => buildCaption({ source: 'quedas', title: drop.title, store, previousPrice: drop.previousPrice, price: drop.currentPrice, percent: drop.dropPercent, seenAt: now, link: postLink(path, 'quedas', id) }), 'quedas');
    }
  } catch (error) { await telegramLog(db, 'error', `Rascunhos de quedas de preço: ${error instanceof Error ? error.message : 'erro'}`); }

  // 2. Mercado Livre: a green-reputation offer at least X% below the page's main offer.
  try {
    const { data: candidates, error } = await db.rpc('telegram_ml_candidates', { _min_percent: Number(settings.ml_min_cheaper_percent), _limit: 60 });
    if (error) throw new Error(error.message);
    const usable = (candidates ?? []).filter(c => Number(c.cheaper_percent) <= MAX_GAP_PERCENT);
    const hits = await catalogHits(usable.map(c => c.object_id));
    const { data: depts } = await db.from('ml_pilot_products').select('object_id,department').in('object_id', usable.map(c => c.object_id));
    const departmentOf = new Map((depts ?? []).map(d => [d.object_id, departmentLabel(d.department)]));
    for (const c of usable) {
      if (created.mercadolivre >= DRAFTS_PER_SOURCE) break;
      const offer = hits.get(c.object_id);
      if (!offer || Math.abs(offer.price - Number(c.our_price)) > 0.01) continue; // the main offer must still be the one on the page
      const store = storeDisplayName(offer.store);
      const price = Number(c.ml_price);
      if (openObjects.has(c.object_id) || storeBlocked('Mercado Livre', rules.blocked_stores) || repeatBlocked(c.object_id, price)) continue;
      const path = `/produto/${c.object_id}`;
      const seen = new Date(c.verified_at);
      const seller = mlSellerLabel(c);
      await insert({ source: 'mercadolivre', dedupe_key: `mercadolivre:${c.object_id}:${c.item_id}:${price}`, object_id: c.object_id, title: offer.title, store: 'Mercado Livre', department: departmentOf.get(c.object_id) ?? offer.category, image_url: offer.imageUrl, page_path: path,
        price, previous_price: Number(c.our_price), percent: Number(c.cheaper_percent), price_seen_at: seen.toISOString(), details: { itemId: c.item_id, seller, mainStore: store, mainPrice: Number(c.our_price) } },
        id => buildCaption({ source: 'mercadolivre', title: offer.title, store, mainPrice: Number(c.our_price), price, percent: Number(c.cheaper_percent), seller, seenAt: seen, link: postLink(path, 'mercadolivre', id) }), 'mercadolivre');
    }
  } catch (error) { await telegramLog(db, 'error', `Rascunhos do Mercado Livre: ${error instanceof Error ? error.message : 'erro'}`); }

  // 3. Blog: every article published after the Telegram queue was created.
  try {
    const { data: posts, error } = await db.from('posts').select('id,slug,titulo,resumo,imagem_url,publicado_em').eq('status', 'publicado')
      .lte('publicado_em', now.toISOString()).gte('publicado_em', settings.blog_since).order('publicado_em', { ascending: true }).limit(20);
    if (error) throw new Error(error.message);
    for (const p of posts ?? []) {
      const path = `/blog/${p.slug}`;
      await insert({ source: 'blog', dedupe_key: `blog:${p.id}`, blog_post_id: p.id, title: p.titulo, store: null, department: 'Blog', image_url: absolute(p.imagem_url), page_path: path, price_seen_at: now.toISOString() },
        id => buildCaption({ source: 'blog', title: p.titulo, summary: p.resumo, link: postLink(path, 'blog', id) }), 'blog');
    }
  } catch (error) { await telegramLog(db, 'error', `Rascunhos do blog: ${error instanceof Error ? error.message : 'erro'}`); }

  await db.from('telegram_settings').update({ drafts_generated_at: now.toISOString() }).eq('singleton', true);
  return created;
}

/** Global send lock: one message at a time and at least about a second between Bot API sends. */
async function acquireSendLock(db: Db) {
  const until = new Date(Date.now() + 60_000).toISOString();
  const { data } = await db.from('telegram_settings').update({ send_lock_until: until }).eq('singleton', true)
    .or(`send_lock_until.is.null,send_lock_until.lt.${new Date().toISOString()}`).select('singleton');
  return !!data?.length;
}
const releaseSendLock = async (db: Db) => { await sleep(1100); await db.from('telegram_settings').update({ send_lock_until: null }).eq('singleton', true); };

export type SendOutcome = { status: 'enviado'; messageId: number } | { status: 'cancelado' | 'falhou' | 'aguardando'; reason: string };

/** Checks every rule at this instant, then sends; used by "Aprovar e enviar agora" and by the scheduler. */
export async function sendPost(db: Db, postId: string): Promise<SendOutcome> {
  const settings = await readSettings(db);
  if (settings.paused) return { status: 'aguardando', reason: 'Todos os envios estão pausados.' };
  if (!await acquireSendLock(db)) return { status: 'aguardando', reason: 'Outro envio está em andamento; tente de novo em instantes.' };
  try {
    const { data: post } = await db.from('telegram_posts').select('*').eq('id', postId).maybeSingle();
    if (!post || (post.status !== 'aprovado' && !(post.status === 'rascunho' && settings.auto_send))) return { status: 'aguardando', reason: 'O post não está aprovado.' };
    const now = new Date();
    let current: { available: boolean; price: number | null } | undefined;
    let fresh: { price: number; previous: number | null; percent: number | null; store?: string } | null = null;
    if (post.source !== 'blog' && post.object_id) {
      const offer = (await catalogHits([post.object_id])).get(post.object_id);
      if (post.source === 'quedas') {
        current = offer ? { available: true, price: offer.price } : { available: false, price: null };
        if (offer && post.previous_price) fresh = { price: offer.price, previous: Number(post.previous_price), percent: (Number(post.previous_price) - offer.price) / Number(post.previous_price) * 100 };
      } else {
        const ml = await currentMlOffer(db, post.object_id);
        current = offer && ml ? { available: true, price: ml.price } : { available: false, price: null };
        if (offer && ml) fresh = { price: ml.price, previous: offer.price, percent: (offer.price - ml.price) / offer.price * 100, store: storeDisplayName(offer.store) };
        if (fresh && (fresh.percent ?? 0) > MAX_GAP_PERCENT) current = { available: false, price: null };
      }
    }
    const check = checkSend({ post: { source: post.source as TelegramSource, object_id: post.object_id, store: post.store, department: post.department, price: post.price === null ? null : Number(post.price) }, rules: rulesOf(settings), now, sent: await sentPosts(db, settings.repeat_days), current });
    if (!check.ok) {
      if (check.action === 'cancel') {
        await db.from('telegram_posts').update({ status: 'cancelado', status_reason: check.reason, updated_at: now.toISOString() }).eq('id', post.id);
        await telegramLog(db, 'info', `Post cancelado no envio: ${check.reason}`, post.id);
        return { status: 'cancelado', reason: check.reason };
      }
      return { status: 'aguardando', reason: check.reason };
    }
    // Unedited captions are refreshed with the price just checked and its time.
    let caption = post.caption;
    if (!post.caption_edited && fresh && post.source !== 'blog') {
      const link = postLink(post.page_path, post.source as TelegramSource, post.id);
      const details = post.details as { seller?: string; mainStore?: string };
      caption = post.source === 'quedas'
        ? buildCaption({ source: 'quedas', title: post.title, store: post.store ?? '', previousPrice: fresh.previous!, price: fresh.price, percent: fresh.percent!, seenAt: now, link })
        : buildCaption({ source: 'mercadolivre', title: post.title, store: fresh.store ?? details.mainStore ?? '', mainPrice: fresh.previous!, price: fresh.price, percent: fresh.percent!, seller: details.seller ?? 'vendedor do Mercado Livre com reputação verde', seenAt: now, link });
    }
    await db.from('telegram_posts').update({ attempts: post.attempts + 1 }).eq('id', post.id);
    let result = post.image_url
      ? await telegramApi<{ message_id: number }>(db, 'sendPhoto', { chat_id: TELEGRAM_CHANNEL, photo: post.image_url, caption })
      : await telegramApi<{ message_id: number }>(db, 'sendMessage', { chat_id: TELEGRAM_CHANNEL, text: caption });
    if (!result.ok && post.image_url && result.status === 400 && /photo|image|file|url|wrong type/i.test(result.description)) {
      await telegramLog(db, 'warning', `Telegram recusou a foto (${result.description}); enviando só o texto.`, post.id);
      await sleep(1100);
      result = await telegramApi<{ message_id: number }>(db, 'sendMessage', { chat_id: TELEGRAM_CHANNEL, text: caption });
    }
    if (!result.ok) {
      const finalFail = result.status !== 429 && result.status !== 0 || post.attempts + 1 >= 3;
      await db.from('telegram_posts').update({ status: finalFail ? 'falhou' : post.status, status_reason: `Telegram: ${result.description}`, updated_at: now.toISOString() }).eq('id', post.id);
      await telegramLog(db, 'error', `Envio falhou (${result.status || 'rede'}): ${result.description}`, post.id);
      return { status: finalFail ? 'falhou' : 'aguardando', reason: result.description };
    }
    const sentAt = new Date().toISOString();
    await db.from('telegram_posts').update({ status: 'enviado', status_reason: null, caption, message_id: result.result.message_id, sent_at: sentAt, sent_price: current?.price ?? post.price,
      approved_at: post.approved_at ?? sentAt, auto_approved: post.status === 'rascunho', updated_at: sentAt }).eq('id', post.id);
    await telegramLog(db, 'info', `Post enviado ao canal (mensagem ${result.result.message_id}).`, post.id);
    return { status: 'enviado', messageId: result.result.message_id };
  } finally { await releaseSendLock(db); }
}

/** Scheduler step: send due approved posts (and drafts too when auto-send is on), at most two per run. */
export async function dispatchDue(db: Db) {
  const settings = await readSettings(db);
  if (settings.paused) return { sent: 0, note: 'pausado' };
  const nowIso = new Date().toISOString();
  const { data: approved } = await db.from('telegram_posts').select('id,scheduled_for').eq('status', 'aprovado').or(`scheduled_for.is.null,scheduled_for.lte.${nowIso}`)
    .order('scheduled_for', { ascending: true, nullsFirst: false }).order('approved_at', { ascending: true }).limit(20);
  let queue = (approved ?? []).map(p => p.id);
  if (settings.auto_send) {
    const { data: drafts } = await db.from('telegram_posts').select('id').eq('status', 'rascunho').order('percent', { ascending: false, nullsFirst: false }).limit(20);
    queue = [...queue, ...(drafts ?? []).map(p => p.id)];
  }
  let sent = 0;
  const notes: string[] = [];
  for (const id of queue) {
    if (sent >= 2) break;
    const outcome = await sendPost(db, id);
    if (outcome.status === 'enviado') sent++;
    else notes.push(outcome.reason);
    // Day, hour and interval limits apply to every post; stop instead of scanning the whole queue.
    if (outcome.status === 'aguardando' && /horário|por dia|Intervalo|pausados|andamento/.test(outcome.reason)) break;
  }
  return { sent, note: notes[0] ?? null };
}

export async function refreshSubscribers(db: Db) {
  const result = await telegramApi<number>(db, 'getChatMemberCount', { chat_id: TELEGRAM_CHANNEL });
  if (!result.ok) { await telegramLog(db, 'error', `Não foi possível ler os inscritos: ${result.description}`); return null; }
  await db.from('telegram_settings').update({ subscribers: result.result, subscribers_at: new Date().toISOString() }).eq('singleton', true);
  return result.result;
}

/** One cron tick: drafts every 30 min, subscriber count every 6 h, then due sends. */
export async function telegramTick(db: Db) {
  const settings = await readSettings(db);
  const age = (iso: string | null) => iso ? Date.now() - Date.parse(iso) : Infinity;
  const drafts = age(settings.drafts_generated_at) >= 29 * 60_000 ? await generateDrafts(db) : null;
  const subscribers = process.env['TELEGRAM_BOT_TOKEN'] && age(settings.subscribers_at) >= 6 * 3_600_000 - 60_000 ? await refreshSubscribers(db) : null;
  const dispatch = process.env['TELEGRAM_BOT_TOKEN'] ? await dispatchDue(db) : { sent: 0, note: 'sem token' };
  return { drafts, subscribers, dispatch, at: saoPauloParts(new Date()).dayKey };
}
