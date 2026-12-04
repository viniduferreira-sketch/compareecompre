import { createHash } from 'node:crypto';

/**
 * Photo check shared by the Awin workflow and the catalog audit. A product photo counts as missing only on
 * explicit evidence: a non-200 answer, a non-image body, Awin's noimage.gif, a picture smaller than
 * MIN_PHOTO_SIDE on either side, or the same bytes used by many different products of one store
 * (that store's "no photo" picture). Network errors and timeouts are unknown and never mark anything.
 */
export const MIN_PHOTO_SIDE = 100;
export const PLACEHOLDER_MIN_PRODUCTS = 8;
/** Different product kinds (first title word) needed: one real photo reused across sizes of one item is not a placeholder. */
export const PLACEHOLDER_MIN_KINDS = 5;
const READ_BYTES = 65536;
const TIMEOUT = 15000;

/** Width/height from the first bytes of a JPEG, PNG, GIF or WebP file (same rule as src/lib/image-size.ts). */
export function imageSize(b) {
  const u16 = i => (b[i] << 8) | b[i + 1];
  const u16le = i => b[i] | (b[i + 1] << 8);
  const u32 = i => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { width: u32(16), height: u32(20) };
  if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return { width: u16le(6), height: u16le(8) };
  if (b.length >= 30 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
    const chunk = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (chunk === 'VP8X') return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
    if (chunk === 'VP8 ') return { width: u16le(26) & 0x3fff, height: u16le(28) & 0x3fff };
    if (chunk === 'VP8L') { const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { width: (v & 0x3fff) + 1, height: ((v >>> 14) & 0x3fff) + 1 }; }
    return null;
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7) || m === 0xff) { i += m === 0xff ? 1 : 2; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: u16(i + 5), width: u16(i + 7) };
      i += 2 + u16(i + 2);
    }
  }
  return null;
}

/** Pure verdict for one answer: a reason string when the photo is missing, null when it is fine or unknown. */
export function photoVerdict({ status, contentType, finalUrl, size }) {
  if (status !== 200) return `http_${status}`;
  if (/\/noimage\.gif(?:$|[?#])/i.test(finalUrl ?? '')) return 'noimage';
  if (!/^image\//i.test(contentType ?? '')) return 'not_image';
  if (size && (size.width < MIN_PHOTO_SIDE || size.height < MIN_PHOTO_SIDE)) return 'too_small';
  return null;
}

async function readHead(res) {
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array();
  const parts = []; let total = 0;
  while (total < READ_BYTES) { const { done, value } = await reader.read(); if (done) break; parts.push(value); total += value.length; }
  await reader.cancel().catch(() => {});
  const out = new Uint8Array(Math.min(total, READ_BYTES)); let at = 0;
  for (const p of parts) { const take = Math.min(p.length, out.length - at); out.set(p.subarray(0, take), at); at += take; if (at >= out.length) break; }
  return out;
}

/** Fetches one photo following redirects. Returns { reason, hash } or null when the answer is unknown (network error). */
export async function probePhoto(url, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { 'User-Agent': 'Mozilla/5.0 CompareECompre', Accept: 'image/*' } });
    if (res.status === 429 || res.status >= 500) { await res.body?.cancel?.(); return null; } // rate limit / outage: unknown
    const head = res.status === 200 ? await readHead(res) : (await res.body?.cancel?.(), new Uint8Array());
    const reason = photoVerdict({ status: res.status, contentType: res.headers.get('content-type'), finalUrl: res.url || url, size: head.length ? imageSize(head) : null });
    return { reason, hash: reason ? null : createHash('sha1').update(head).digest('hex') };
  } catch { return null; }
}

const titleKey = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean).slice(0, 1).join(' ');

/**
 * Same bytes on at least PLACEHOLDER_MIN_PRODUCTS products of one store spanning PLACEHOLDER_MIN_KINDS product kinds
 * (first title word) is the store's "no photo" picture; one photo reused for sizes of a socket or drill stays valid.
 */
export function placeholderHashes(items) {
  const byKey = new Map();
  for (const { store, hash, title } of items) {
    if (!hash) continue;
    const key = `${store}\u0000${hash}`;
    const entry = byKey.get(key) ?? { count: 0, kinds: new Set() };
    entry.count++; entry.kinds.add(titleKey(title));
    byKey.set(key, entry);
  }
  return new Set([...byKey].filter(([, e]) => e.count >= PLACEHOLDER_MIN_PRODUCTS && e.kinds.size >= PLACEHOLDER_MIN_KINDS).map(([key]) => key));
}

/** Runs probePhoto over unique URLs with bounded concurrency; returns Map url -> result (null = unknown). */
export async function probeMany(urls, { fetchImpl = fetch, concurrency = 24, onProgress } = {}) {
  const unique = [...new Set(urls.filter(Boolean))];
  const results = new Map(); let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, unique.length) }, async () => {
    while (next < unique.length) { const url = unique[next++]; results.set(url, await probePhoto(url, fetchImpl)); if (onProgress && ++done % 2000 === 0) onProgress(done, unique.length); }
  }));
  return results;
}

/**
 * Workflow step: checks each feed row's first photo. When it is missing, the next working feed photo is used;
 * when none works the row gets page_image_url = '' (awinImages then returns no photo, so the record is stored
 * with image_missing). Rows already repaired from the product page keep that photo; unknown answers change nothing.
 */
export async function markMissingFeedPhotos(rows, { fetchImpl = fetch, concurrency = 24 } = {}) {
  const { awinImages } = await import('./awin-images.mjs');
  const pending = rows.filter(r => typeof r.page_image_url !== 'string').map(row => ({ row, urls: awinImages(row) })).filter(x => x.urls.length);
  const results = await probeMany(pending.map(x => x.urls[0]), { fetchImpl, concurrency });
  const placeholders = placeholderHashes(pending.map(({ row, urls }) => ({ store: String(row.merchant_name ?? ''), hash: results.get(urls[0])?.hash ?? null, title: row.product_name })));
  const reasonOf = (row, url, r) => r?.reason ?? (r?.hash && placeholders.has(`${row.merchant_name ?? ''}\u0000${r.hash}`) ? 'store_placeholder' : null);
  const reasons = {}; let missing = 0;
  for (const { row, urls } of pending) {
    const reason = reasonOf(row, urls[0], results.get(urls[0]));
    if (!reason) continue;
    let replacement = '';
    for (const alt of urls.slice(1, 3)) {
      const r = await probePhoto(alt, fetchImpl);
      if (r && !reasonOf(row, alt, r)) { replacement = alt; break; }
    }
    row.page_image_url = replacement;
    if (!replacement) { missing++; reasons[reason] = (reasons[reason] ?? 0) + 1; }
  }
  return { checked: pending.length, missing, reasons };
}
