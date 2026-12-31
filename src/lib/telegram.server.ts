import { publicProductId, toObjectId } from './product-code';
import { RETIRED_POST_FILTER } from './blog-public';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { searchPublicProducts } from './public-product-search';
import { relatedOffer } from './related-products';
import { storeDisplayName, storeSlug } from './store-pages';
import { departmentLabel } from './departments';
import { BUTTON_TEXT, buildCaption, checkSend, historyFacts, MIN_IMAGE_SIDE, mlSellerLabel, newShortCode, saoPauloParts, shortLink, SITE_URL, storeBlocked, storeDiscountExcluded, TELEGRAM_CHANNEL, withTelegramCategory, type ProductCaption, type SentPost, type TelegramRules, type TelegramSource } from './telegram-posts';
import { imageSize } from './image-size';
import { productGalleryImages } from './product-gallery';

type Db = SupabaseClient<Database>;
type Post = Database['public']['Tables']['telegram_posts']['Row'];
type Settings = Database['public']['Tables']['telegram_settings']['Row'];
const DRAFTS_PER_SOURCE = 5;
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
  const { data, error } = await db.from('telegram_posts').select('object_id,store,department,sent_at,sent_price,source,brand').not('sent_at', 'is', null).gte('sent_at', since).limit(2000);
  if (error) throw new Error('Não foi possível ler os posts enviados.');
  return (data ?? []).map(r => ({ ...r, sent_at: r.sent_at!, sent_price: r.sent_price === null ? null : Number(r.sent_price) }));
}

/** Current visible catalog entries (available, approved, not hidden) by id, with the raw hit for brand/type. */
async function catalogHits(ids: string[]) {
  const out = new Map<string, ReturnType<typeof relatedOffer> & { brand: string | null }>();
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    if (!chunk.length) continue;
    const result = await searchPublicProducts({ filters: `(${chunk.map(id => `objectID:${JSON.stringify(id)}`).join(' OR ')})`, limit: 100 });
    // Public search answers with the site's own product codes; posts and history keep internal IDs.
    for (const hit of result.hits) out.set(toObjectId(hit.objectID), { ...relatedOffer(hit), brand: hit.brand ?? null });
  }
  return out;
}

async function currentMlOffer(db: Db, objectId: string) {
  const { data } = await db.rpc('ml_pilot_public_offers', { _object_id: objectId });
  const best = (data ?? [])[0];
  return best ? { price: Number(best.price), seller: best } : null;
}

const absolute = (url: string | null) => !url ? null : url.startsWith('http') ? url : `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
/** Mercado Livre pictures: never the thumbnail variant, always the full "-O" picture. */
const fullMlPicture = (url: string) => /mlstatic\.com/.test(url) ? url.replace('/D_Q_NP_', '/D_NQ_NP_').replace(/-[A-Z](\.(?:jpg|jpeg|webp|png))$/i, '-O$1') : url;

/** First bytes of the photo are enough to read its size; null when it cannot be read. */
export async function measureImage(url: string) {
  try {
    const response = await fetch(url, { headers: { Range: 'bytes=0-131071', Accept: 'image/*' }, redirect: 'follow', signal: AbortSignal.timeout(8000) });
    if (!response.ok || !response.body) return null;
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = []; let total = 0;
    while (total < 131072) { const { done, value } = await reader.read(); if (done || !value) break; chunks.push(value); total += value.length; }
    await reader.cancel().catch(() => undefined);
    const bytes = new Uint8Array(total); let offset = 0;
    for (const c of chunks) { bytes.set(c, offset); offset += c.length; }
    return imageSize(bytes);
  } catch { return null; }
}

/** Main photo at the product page's size (800 px gallery image); below 500 px the post goes without photo. */
async function choosePhoto(candidates: string[]) {
  const main = productGalleryImages(candidates.filter(Boolean).map(fullMlPicture))[0] ?? null;
  if (!main) return { image: null, flags: ['sem_imagem'], size: null };
  const size = await measureImage(main);
  if (!size || size.width < MIN_IMAGE_SIDE || size.height < MIN_IMAGE_SIDE) return { image: null, flags: ['imagem_pequena'], size };
  return { image: main, flags: [] as string[], size };
}

type Facts = { images: string[]; attributes: Array<{ name: string; value: string }>; description: string | null; history: Array<{ date: string; price: number }>; brand: string | null };
async function productFacts(objectId: string, fallbackImage: string | null, brand: string | null): Promise<Facts> {
  if (objectId.startsWith('awin-') || objectId.startsWith('lomadee-')) {
    const { getAwinProductDetail } = await import('./awin-product.server');
    const detail = await getAwinProductDetail(objectId).catch(() => null);
    if (detail) return { images: [...detail.images, ...(detail.pageImages ?? [])], attributes: detail.attributes.map(a => ({ name: a.name, value: a.value })),
      description: detail.description || null, history: detail.priceHistory, brand: brand ?? detail.attributes.find(a => /^marca$/i.test(a.name))?.value ?? null };
  }
  const { readRealPriceHistory } = await import('./price-history.server');
  const history = (await readRealPriceHistory(objectId).catch(() => new Map())).get(objectId) ?? [];
  return { images: fallbackImage ? [fallbackImage] : [], attributes: [], description: null, history: history.map((h: { date: string; price: number }) => ({ date: h.date, price: h.price })), brand };
}

/** Active coupon of the same store, linked by the store identifier (as on /loja/<slug>). */
async function storeCoupons() {
  try {
    const [{ readVisibleCoupons }, { couponIsCurrent }] = await Promise.all([import('./coupons.server'), import('./store-promo')]);
    const coupons = (await readVisibleCoupons()).filter(c => couponIsCurrent(c) && c.store_slug && c.code);
    return (store: string) => coupons.find(c => c.store_slug === storeSlug(store))?.code ?? null;
  } catch { return () => null; }
}

async function inBatches<T, R>(items: T[], size: number, run: (item: T) => Promise<R>) {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...await Promise.all(items.slice(i, i + size).map(run)));
  return out;
}

type Candidate = {
  source: Exclude<TelegramSource, 'blog'>; dedupe: string; objectId: string; title: string; store: string; department: string | null; brand: string | null;
  fallbackImage: string | null; pagePath: string; price: number; previous: number; percent: number; seenAt: Date; details: Record<string, unknown>;
  seller?: string; mainStore?: string;
};

/** Create "Rascunho" posts from the four sources; duplicates and blocked stores are skipped. */
export async function generateDrafts(db: Db, options: { replaceOpenDrafts?: boolean } = {}) {
  const settings = await readSettings(db);
  const rules = rulesOf(settings);
  const now = new Date();
  if (options.replaceOpenDrafts) {
    const { data: old } = await db.from('telegram_posts').select('id,dedupe_key').eq('status', 'rascunho').limit(500);
    for (const row of old ?? []) await db.from('telegram_posts').update({ status: 'cancelado', status_reason: 'Substituído por um rascunho no novo formato.', dedupe_key: `${row.dedupe_key}:substituido:${row.id}`, updated_at: now.toISOString() }).eq('id', row.id);
  }
  const sent = await sentPosts(db, settings.repeat_days);
  const { data: open } = await db.from('telegram_posts').select('object_id,blog_post_id').in('status', ['rascunho', 'aprovado']).limit(2000);
  const openObjects = new Set((open ?? []).map(r => r.object_id).filter(Boolean));
  const created: Record<TelegramSource, number> = { quedas: 0, mercadolivre: 0, desconto_loja: 0, blog: 0 };
  const couponOf = await storeCoupons();
  const insert = async (row: Omit<Database['public']['Tables']['telegram_posts']['Insert'], 'caption' | 'id' | 'short_code'>, caption: string, source: TelegramSource) => {
    const { data, error } = await db.from('telegram_posts').upsert({ ...row, id: crypto.randomUUID(), short_code: newShortCode(), caption }, { onConflict: 'dedupe_key', ignoreDuplicates: true }).select('id');
    if (error) { await telegramLog(db, 'error', `Falha ao criar rascunho (${source}): ${error.message}`); return; }
    if (data?.length) { created[source]++; if (row.object_id) openObjects.add(row.object_id); }
  };
  // A product already posted recently only becomes a draft again when the repeat rule would let it through.
  const repeatBlocked = (objectId: string, price: number) => {
    const check = checkSend({ post: { source: 'quedas', object_id: objectId, store: null, department: null, price }, rules: { ...rules, window_start_hour: 0, window_end_hour: 24, max_per_day: 1e6, min_interval_minutes: 0 }, now, sent, current: { available: true, price } });
    return !check.ok;
  };
  const usable = (objectId: string, store: string, price: number) => !openObjects.has(objectId) && !storeBlocked(store, rules.blocked_stores) && !repeatBlocked(objectId, price);
  const { suggestBullets, lastTelegramAiError } = await import('./telegram-ai.server');
  let aiFailures = 0;

  /** Photo, history facts, coupon and AI bullets, then the HTML caption. */
  const draft = async (c: Candidate) => {
    const facts = await productFacts(c.objectId, c.fallbackImage, c.brand);
    const [photo, ai] = await Promise.all([choosePhoto(facts.images.length ? facts.images : c.fallbackImage ? [c.fallbackImage] : []), suggestBullets({ title: c.title, brand: facts.brand, attributes: facts.attributes, description: facts.description })]);
    if (!ai) aiFailures++;
    const history = historyFacts(facts.history, now, c.price, c.previous);
    const coupon = c.source === 'mercadolivre' ? null : couponOf(c.store);
    const captionInput = { source: c.source, title: c.title, store: c.store, price: c.price, previousPrice: c.previous, percent: c.percent, seenAt: c.seenAt,
      coupon, bullets: ai?.benefits ?? [], weakness: ai?.weakness ?? null, lowestDays: history.lowestDays, previousInHistory: history.previousSeen,
      ...(c.seller ? { seller: c.seller } : {}), ...(c.mainStore ? { mainStore: c.mainStore } : {}) } satisfies ProductCaption;
    const flags = [...photo.flags, ...(ai && (ai.benefits.length || ai.weakness) ? ['sugerido_ia'] : [])];
    await insert({ source: c.source, dedupe_key: c.dedupe, object_id: c.objectId, title: c.title, store: c.store, department: c.department, brand: facts.brand, image_url: photo.image, page_path: c.pagePath,
      price: c.price, previous_price: c.previous, percent: c.percent, price_seen_at: c.seenAt.toISOString(), flags,
      details: { ...c.details, caption: { category: c.department, coupon, bullets: captionInput.bullets, weakness: captionInput.weakness, lowestDays: history.lowestDays, previousInHistory: history.previousSeen, seller: c.seller ?? null, mainStore: c.mainStore ?? null }, imageSize: photo.size } },
      withTelegramCategory(buildCaption(captionInput), c.department), c.source);
  };

  // 1. Price drops: the same rule as /quedas-de-preco, from the configured minimum.
  try {
    const { loadPriceDrops } = await import('./price-drops.server');
    const drops = (await loadPriceDrops()).filter(d => d.dropPercent >= Number(settings.min_drop_percent)).sort((a, b) => b.dropPercent - a.dropPercent);
    const perStore = new Map<string, number>(); const picked: Candidate[] = [];
    for (const drop of drops) {
      if (picked.length >= DRAFTS_PER_SOURCE) break;
      const store = storeDisplayName(drop.store);
      if ((perStore.get(store) ?? 0) >= DRAFTS_PER_STORE || !usable(toObjectId(drop.id), store, drop.currentPrice)) continue;
      perStore.set(store, (perStore.get(store) ?? 0) + 1);
      picked.push({ source: 'quedas', dedupe: `quedas:${toObjectId(drop.id)}:${drop.currentPrice}`, objectId: toObjectId(drop.id), title: drop.title, store, department: drop.category ? departmentLabel(drop.category) : null, brand: null,
        fallbackImage: drop.imageUrl, pagePath: `/produto/${publicProductId(drop.id, drop.title)}`, price: drop.currentPrice, previous: drop.previousPrice, percent: drop.dropPercent, seenAt: now, details: { changedAt: drop.changedAt } });
    }
    const hits = await catalogHits(picked.map(p => p.objectId));
    await inBatches(picked.map(p => ({ ...p, brand: hits.get(p.objectId)?.brand ?? null })), 2, draft);
  } catch (error) { await telegramLog(db, 'error', `Rascunhos de quedas de preço: ${error instanceof Error ? error.message : 'erro'}`); }

  // 2. Mercado Livre: a green-reputation offer at least X% below the page's main offer.
  try {
    const { data: candidates, error } = await db.rpc('telegram_ml_candidates', { _min_percent: Number(settings.ml_min_cheaper_percent), _limit: 60 });
    if (error) throw new Error(error.message);
    const list = (candidates ?? []).filter(c => Number(c.cheaper_percent) <= MAX_GAP_PERCENT);
    const hits = await catalogHits(list.map(c => c.object_id));
    const { data: depts } = await db.from('ml_pilot_products').select('object_id,department').in('object_id', list.map(c => c.object_id));
    const departmentOf = new Map((depts ?? []).map(d => [d.object_id, departmentLabel(d.department)]));
    const picked: Candidate[] = [];
    for (const c of list) {
      if (picked.length >= DRAFTS_PER_SOURCE) break;
      const offer = hits.get(c.object_id);
      if (!offer || Math.abs(offer.price - Number(c.our_price)) > 0.01) continue; // the main offer must still be the one on the page
      const price = Number(c.ml_price);
      if (!usable(c.object_id, 'Mercado Livre', price)) continue;
      const mainStore = storeDisplayName(offer.store);
      const seller = mlSellerLabel(c);
      picked.push({ source: 'mercadolivre', dedupe: `mercadolivre:${c.object_id}:${c.item_id}:${price}`, objectId: c.object_id, title: offer.title, store: 'Mercado Livre', department: departmentOf.get(c.object_id) ?? offer.category, brand: offer.brand,
        fallbackImage: offer.imageUrl, pagePath: `/produto/${publicProductId(c.object_id, offer.title)}`, price, previous: Number(c.our_price), percent: Number(c.cheaper_percent), seenAt: new Date(c.verified_at),
        details: { itemId: c.item_id, seller, mainStore, mainPrice: Number(c.our_price) }, seller, mainStore });
    }
    await inBatches(picked, 2, draft);
  } catch (error) { await telegramLog(db, 'error', `Rascunhos do Mercado Livre: ${error instanceof Error ? error.message : 'erro'}`); }

  // 3. Store discount: "de" price informed by the store, at least X% off, in stock; one brand per run (and per day at send).
  try {
    const min = Number(settings.store_discount_min_percent);
    const result = await searchPublicProducts({ filters: `discountPercent >= ${min} AND discountPercent <= ${MAX_GAP_PERCENT}`, limit: 100 });
    const brands = new Set<string>(); const perStore = new Map<string, number>(); const picked: Candidate[] = [];
    for (const hit of result.hits) {
      if (picked.length >= DRAFTS_PER_SOURCE) break;
      const offer = relatedOffer(hit);
      const original = Number(hit.originalPrice), price = Number(hit.price);
      if (!(original > price && price > 0) || storeDiscountExcluded({ title: offer.title, audience: (hit.audience ?? []).join(' '), productType: hit.productType ?? null, category: offer.category })) continue;
      const store = storeDisplayName(offer.store);
      const brand = (hit.brand ?? '').trim();
      const brandKey = brand.toLocaleLowerCase('pt-BR');
      if (!brand || brands.has(brandKey) || (perStore.get(store) ?? 0) >= DRAFTS_PER_STORE || !usable(toObjectId(hit.objectID), store, price)) continue;
      brands.add(brandKey); perStore.set(store, (perStore.get(store) ?? 0) + 1);
      picked.push({ source: 'desconto_loja', dedupe: `desconto_loja:${toObjectId(hit.objectID)}:${price}`, objectId: toObjectId(hit.objectID), title: offer.title, store, department: offer.category ? departmentLabel(offer.category) : null, brand,
        fallbackImage: offer.imageUrl, pagePath: `/produto/${publicProductId(hit.objectID, offer.title)}`, price, previous: original, percent: Number(hit.discountPercent ?? ((original - price) / original) * 100), seenAt: now, details: { storeDiscount: true } });
    }
    await inBatches(picked, 2, draft);
  } catch (error) { await telegramLog(db, 'error', `Rascunhos de desconto da loja: ${error instanceof Error ? error.message : 'erro'}`); }

  // 4. Blog: every article published after the Telegram queue was created.
  try {
    const { data: posts, error } = await db.from('posts').select('id,slug,titulo,resumo,imagem_url,publicado_em,categorias(nome)').eq('status', 'publicado').not('slug', 'in', RETIRED_POST_FILTER)
      .lte('publicado_em', now.toISOString()).gte('publicado_em', settings.blog_since).order('publicado_em', { ascending: true }).limit(20);
    if (error) throw new Error(error.message);
    for (const p of posts ?? []) {
      const photo = await choosePhoto(p.imagem_url ? [absolute(p.imagem_url)!] : []);
      await insert({ source: 'blog', dedupe_key: `blog:${p.id}`, blog_post_id: p.id, title: p.titulo, store: null, department: 'Blog', image_url: photo.image, page_path: `/blog/${p.slug}`, price_seen_at: now.toISOString(), flags: photo.flags },
        withTelegramCategory(buildCaption({ source: 'blog', title: p.titulo, summary: p.resumo }), p.categorias?.nome), 'blog');
    }
  } catch (error) { await telegramLog(db, 'error', `Rascunhos do blog: ${error instanceof Error ? error.message : 'erro'}`); }

  if (aiFailures) await telegramLog(db, 'warning', `Destaques por IA indisponíveis em ${aiFailures} rascunho(s); foram criados sem destaques. ${lastTelegramAiError()}`.trim());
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
      if (post.source === 'quedas' || post.source === 'desconto_loja') {
        current = offer ? { available: true, price: offer.price } : { available: false, price: null };
        const previous = post.source === 'desconto_loja' ? (offer?.originalPrice ?? null) : (post.previous_price === null ? null : Number(post.previous_price));
        if (offer && previous && previous > offer.price) fresh = { price: offer.price, previous, percent: (previous - offer.price) / previous * 100 };
        // A store discount that disappeared is no longer the offer that was approved.
        if (post.source === 'desconto_loja' && offer && !fresh) current = { available: false, price: null };
      } else {
        const ml = await currentMlOffer(db, post.object_id);
        current = offer && ml ? { available: true, price: ml.price } : { available: false, price: null };
        if (offer && ml) fresh = { price: ml.price, previous: offer.price, percent: (offer.price - ml.price) / offer.price * 100, store: storeDisplayName(offer.store) };
        if (fresh && (fresh.percent ?? 0) > MAX_GAP_PERCENT) current = { available: false, price: null };
      }
    }
    const check = checkSend({ post: { source: post.source as TelegramSource, object_id: post.object_id, store: post.store, department: post.department, brand: post.brand, price: post.price === null ? null : Number(post.price) }, rules: rulesOf(settings), now, sent: await sentPosts(db, settings.repeat_days), current });
    if (!check.ok) {
      if (check.action === 'cancel') {
        await db.from('telegram_posts').update({ status: 'cancelado', status_reason: check.reason, updated_at: now.toISOString() }).eq('id', post.id);
        await telegramLog(db, 'info', `Post cancelado no envio: ${check.reason}`, post.id);
        return { status: 'cancelado', reason: check.reason };
      }
      return { status: 'aguardando', reason: check.reason };
    }
    // Unedited captions are rebuilt with the price just checked and its time; edited ones go exactly as written.
    let caption = post.caption;
    if (!post.caption_edited && fresh && post.source !== 'blog') {
      const saved = ((post.details as { caption?: Partial<ProductCaption> & { category?: string | null; seller?: string | null; mainStore?: string | null } }).caption) ?? {};
      caption = buildCaption({ source: post.source as ProductCaption['source'], title: post.title, store: post.store ?? '', price: fresh.price, previousPrice: fresh.previous!, percent: fresh.percent!, seenAt: now,
        coupon: saved.coupon ?? null, bullets: saved.bullets ?? [], weakness: saved.weakness ?? null, previousInHistory: saved.previousInHistory ?? false,
        // "Menor preço dos últimos N dias" stays only if the price did not go up since the draft.
        lowestDays: post.price !== null && fresh.price <= Number(post.price) + 0.005 ? saved.lowestDays ?? null : null,
        ...(saved.seller ? { seller: saved.seller } : {}), ...(fresh.store ?? saved.mainStore ? { mainStore: (fresh.store ?? saved.mainStore)! } : {}) });
      caption = withTelegramCategory(caption, saved.category);
    }
    const shortCode = post.short_code ?? newShortCode();
    if (!post.short_code) await db.from('telegram_posts').update({ short_code: shortCode }).eq('id', post.id);
    const link = shortLink(shortCode);
    const button = { inline_keyboard: [[{ text: BUTTON_TEXT[post.source as TelegramSource], url: link }]] };
    await db.from('telegram_posts').update({ attempts: post.attempts + 1 }).eq('id', post.id);
    // HTML with a button; fallbacks: photo refused → text only; button refused → the same short link as a clickable line; markup refused → the text as written.
    let usePhoto = !!post.image_url, useButton = true, useHtml = true;
    let result: Awaited<ReturnType<typeof telegramApi<{ message_id: number }>>>;
    for (let attempt = 0; ; attempt++) {
      const text = useButton ? caption : `${caption}\n\n${useHtml ? `<a href="${link}">${BUTTON_TEXT[post.source as TelegramSource]}</a>` : `${BUTTON_TEXT[post.source as TelegramSource]}: ${link}`}`;
      const common = { chat_id: TELEGRAM_CHANNEL, ...(useHtml ? { parse_mode: 'HTML' } : {}), ...(useButton ? { reply_markup: button } : {}) };
      result = usePhoto
        ? await telegramApi<{ message_id: number }>(db, 'sendPhoto', { ...common, photo: post.image_url, caption: text })
        : await telegramApi<{ message_id: number }>(db, 'sendMessage', { ...common, text, link_preview_options: { is_disabled: true } });
      if (result.ok || result.status !== 400 || attempt >= 3) break;
      if (useHtml && /parse entities|can't find end|unsupported start tag|unexpected end tag/i.test(result.description)) { useHtml = false; await telegramLog(db, 'warning', `Telegram não aceitou a formatação (${result.description}); enviando o texto como foi escrito.`, post.id); }
      else if (useButton && /button|reply markup|inline keyboard|BUTTON_URL/i.test(result.description)) { useButton = false; await telegramLog(db, 'warning', `Telegram recusou o botão (${result.description}); enviando o link curto no texto.`, post.id); }
      else if (usePhoto && /photo|image|file|wrong type|IMAGE_PROCESS|webpage/i.test(result.description)) { usePhoto = false; await telegramLog(db, 'warning', `Telegram recusou a foto (${result.description}); enviando só o texto.`, post.id); }
      else break;
      await sleep(1100);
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
