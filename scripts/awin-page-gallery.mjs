import { photoKey } from './photo-key.mjs';

/**
 * Extra product photos read from the store's own product page, for Awin products whose feed carries one photo.
 * Only structured data is read: schema.org Product JSON-LD and the VTEX page state for the linked SKU.
 * robots.txt is honoured; a blocked store or an image that does not load leaves the feed photo alone.
 */
export const PAGE_GALLERY_UA = 'Mozilla/5.0 (compatible; CompareECompreBot/1.0; +https://compareecompre.com/sobre-nos)';
const BOT_TOKEN = 'compareecomprebot';
const TIMEOUT = 15000;

function ruleRegex(pattern) {
  const anchored = pattern.endsWith('$');
  const body = (anchored ? pattern.slice(0, -1) : pattern).replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${body}${anchored ? '$' : ''}`);
}

/** robots.txt rules for our crawler: its own group if present, else "*". Longest matching rule wins; ties allow. */
export function robotsRules(text) {
  const groups = []; let current = null; let lastWasAgent = false;
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase(); const value = m[2].trim();
    if (key === 'user-agent') {
      if (!lastWasAgent) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(value.toLowerCase()); lastWasAgent = true; continue;
    }
    lastWasAgent = false;
    if (!current || (key !== 'allow' && key !== 'disallow')) continue;
    if (key === 'disallow' && !value) continue;
    current.rules.push({ allow: key === 'allow', pattern: value, regex: ruleRegex(value) });
  }
  const own = groups.filter(g => g.agents.some(a => a !== '*' && BOT_TOKEN.includes(a)));
  const chosen = own.length ? own : groups.filter(g => g.agents.includes('*'));
  return chosen.flatMap(g => g.rules);
}

export function robotsAllows(rules, url) {
  const u = new URL(url); const path = u.pathname + u.search;
  let best = null;
  for (const rule of rules) {
    if (!rule.regex.test(path)) continue;
    if (!best || rule.pattern.length > best.pattern.length || (rule.pattern.length === best.pattern.length && rule.allow)) best = rule;
  }
  return !best || best.allow;
}

/** Reads robots.txt. Missing (404/410) allows everything; refusals (401/403/429), server errors and network failures block. */
export async function readRobots(origin, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(`${origin}/robots.txt`, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { 'User-Agent': PAGE_GALLERY_UA } });
    if (res.ok) return { blocked: false, rules: robotsRules(await res.text()) };
    await res.body?.cancel?.();
    if (res.status === 404 || res.status === 410) return { blocked: false, rules: [] };
    return { blocked: true, status: res.status, rules: [] };
  } catch { return { blocked: true, status: null, rules: [] }; }
}

function httpsUrl(value, base) {
  try { const url = new URL(String(value).trim(), base); return url.protocol === 'https:' ? url.href : null; } catch { return null; }
}

function imageValues(image) {
  if (!image) return [];
  if (Array.isArray(image)) return image.flatMap(imageValues);
  if (typeof image === 'string') return [image];
  if (typeof image === 'object') return [image.contentUrl ?? image.url].filter(v => typeof v === 'string');
  return [];
}

/** Product.image from every JSON-LD block (arrays, @graph and ImageObject included). */
export function jsonLdProductImages(html, pageUrl) {
  const out = [];
  for (const m of String(html).matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data; try { data = JSON.parse(m[1].trim()); } catch { continue; }
    const nodes = [];
    const walk = n => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { nodes.push(n); if (n['@graph']) walk(n['@graph']); } };
    walk(data);
    for (const node of nodes) {
      const types = [].concat(node['@type'] ?? []).map(String);
      if (!types.includes('Product')) continue;
      for (const v of imageValues(node.image)) { const url = httpsUrl(v, pageUrl); if (url) out.push(url); }
    }
  }
  return out;
}

/** VTEX stores: the images of the linked SKU (?idsku=) in the page state of the product named by the URL slug. */
export function vtexSkuImages(html, pageUrl) {
  const m = /<template\b[^>]*data-varname\s*=\s*["']__STATE__["'][^>]*>\s*<script>([\s\S]*?)<\/script>/i.exec(String(html));
  if (!m) return [];
  let state; try { state = JSON.parse(m[1]); } catch { return []; }
  const url = new URL(pageUrl);
  const slug = /^\/([^/]+)\/p\/?$/.exec(url.pathname)?.[1];
  const product = slug ? state[`Product:${decodeURIComponent(slug)}`] : null;
  if (!product || !Array.isArray(product.items)) return [];
  const items = product.items.map(ref => state[ref?.id]).filter(Boolean);
  const sku = url.searchParams.get('idsku') ?? url.searchParams.get('skuId');
  const item = (sku && items.find(i => String(i.itemId) === sku)) || (sku ? null : items[0]);
  if (!item || !Array.isArray(item.images)) return [];
  return item.images.map(ref => state[ref?.id]?.imageUrl).map(v => (typeof v === 'string' ? httpsUrl(v, pageUrl) : null)).filter(Boolean);
}

/** Distinct page photos (one per photo, whatever the size), excluding the photos the feed already has. */
export function extraPagePhotos(html, pageUrl, feedImages = []) {
  const seen = new Set(feedImages.map(photoKey));
  const out = [];
  for (const image of [...jsonLdProductImages(html, pageUrl), ...vtexSkuImages(html, pageUrl)]) {
    const key = photoKey(image);
    if (seen.has(key)) continue;
    seen.add(key); out.push(image);
  }
  return out;
}

/** true = the photo loads, false = explicit answer that it does not (404/410, not an image), null = unknown (rate limit, server error, network). */
export async function imageLoads(url, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { 'User-Agent': PAGE_GALLERY_UA, Accept: 'image/*' } });
    await res.body?.cancel?.();
    if (res.status === 429 || res.status >= 500) return null;
    return res.ok && /^image\//i.test(res.headers.get('content-type') ?? '');
  } catch { return null; }
}

/**
 * One product page: status ok/none/gone/blocked/error plus extra photos.
 * Photos answering 404/410 or not being images are dropped. When the photo server refuses to answer (rate limit),
 * the photo listed in the store's own product data is kept unverified: the product page hides it if it fails to load.
 */
export async function readPagePhotos(pageUrl, feedImages, { fetchImpl = fetch, checkImage = url => imageLoads(url, fetchImpl) } = {}) {
  let res;
  try {
    res = await fetchImpl(pageUrl, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { 'User-Agent': PAGE_GALLERY_UA, Accept: 'text/html' } });
  } catch { return { status: 'error', images: [], unverified: 0 }; }
  if (res.status === 404 || res.status === 410) { await res.body?.cancel?.(); return { status: 'gone', images: [], unverified: 0 }; }
  if ([401, 403, 429].includes(res.status)) { await res.body?.cancel?.(); return { status: 'blocked', images: [], unverified: 0 }; }
  if (!res.ok || !/html/i.test(res.headers.get('content-type') ?? '')) { await res.body?.cancel?.(); return { status: 'error', images: [], unverified: 0 }; }
  const candidates = extraPagePhotos(await res.text(), res.url || pageUrl, feedImages);
  const images = []; let unverified = 0;
  for (const image of candidates) {
    const loads = await checkImage(image);
    if (loads === false) continue;
    if (loads === null) unverified++;
    images.push(image);
  }
  return { status: images.length ? 'ok' : 'none', images, unverified };
}
