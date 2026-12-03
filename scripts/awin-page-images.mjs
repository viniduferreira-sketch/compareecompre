import { awinImages } from './awin-images.mjs';

/**
 * Some merchants move their shop and the feed keeps image URLs that answer 404/410
 * (Awin's productserve copies then show "No image available"). The feed still links the
 * product page (merchant_deep_link), whose og:image is the photo the store publishes now.
 */
const PROXY_HOSTS = new Set(['images2.productserve.com']);
const TIMEOUT = 15000;

/** First image URL served by the merchant itself (productserve copies only mirror it). */
function directImage(row) {
  return awinImages(row).find(u => !PROXY_HOSTS.has(new URL(u).host)) ?? null;
}

export async function imageIsLive(url, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { 'User-Agent': 'Mozilla/5.0 CompareECompre' } });
    await res.body?.cancel?.();
    return res.ok && /^image\//i.test(res.headers.get('content-type') ?? '');
  } catch { return null; } // network error: unknown, not evidence that the image is gone
}

/** The feed's images are dead when every probed row (up to 3) answers without an image and none fails with a network error. */
export async function feedImagesAreDead(rows, fetchImpl = fetch) {
  const urls = [...new Set(rows.map(directImage).filter(Boolean))].slice(0, 3);
  if (!urls.length) return false;
  const results = await Promise.all(urls.map(u => imageIsLive(u, fetchImpl)));
  return results.every(r => r === false);
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return m ? (m[2] ?? m[3] ?? '').replace(/&amp;/g, '&').trim() : null;
}

/** og:image from a product page HTML; null when absent or not HTTPS. */
export function pageOgImage(html, pageUrl) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = (attr(tag, 'property') ?? attr(tag, 'name') ?? '').toLowerCase();
    if (key !== 'og:image' && key !== 'og:image:secure_url') continue;
    const content = attr(tag, 'content');
    if (!content) continue;
    try {
      const url = new URL(content, pageUrl);
      if (url.protocol === 'https:') return url.href;
    } catch { /* ignore */ }
  }
  return null;
}

/**
 * Reads the product page. { gone: true } only on explicit evidence that the product left the shop:
 * HTTP 404/410 or a redirect to the home page. Rate limits, timeouts and other errors return null (unknown).
 */
export async function resolvePageImage(pageUrl, fetchImpl = fetch) {
  try {
    if (new URL(pageUrl).protocol !== 'https:') return null;
    let res;
    // Shops rate-limit page reads (HTTP 429): wait as asked (at most 20 s) and try again, up to 4 times.
    for (let attempt = 0; ; attempt++) {
      res = await fetchImpl(pageUrl, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { 'User-Agent': 'Mozilla/5.0 CompareECompre', Accept: 'text/html' } });
      if (res.status !== 429 || attempt === 3) break;
      await res.body?.cancel?.();
      const wait = Math.min(20, Number(res.headers.get('retry-after')) || 2 ** (attempt + 1));
      await new Promise(resolve => setTimeout(resolve, wait * 1000));
    }
    if (res.status === 404 || res.status === 410) { await res.body?.cancel?.(); return { gone: true }; }
    if (!res.ok || !/html/i.test(res.headers.get('content-type') ?? '')) return null;
    const finalUrl = res.url || pageUrl;
    if (new URL(finalUrl).pathname.replace(/\/+$/, '') === '') { await res.body?.cancel?.(); return { gone: true }; }
    const image = pageOgImage(await res.text(), finalUrl);
    return image ? { image, page: finalUrl } : null;
  } catch { return null; }
}

/**
 * When the feed's own image URLs are gone, sets row.page_image_url from each product page.
 * An og:image shared by more than 5 different pages is the shop logo/banner (e.g. a category page or a product
 * page without photos), not a product photo. Those rows and pages answering 404/410 or redirecting home get
 * row.page_unavailable = '1', which the normalizer turns into status "unavailable".
 */
export async function repairDeadFeedImages(rows, { fetchImpl = fetch, maxRows = 3000, concurrency = 1, delayMs = 1000 } = {}) {
  if (!rows.length || rows.length > maxRows || !(await feedImagesAreDead(rows, fetchImpl))) return { repaired: 0, missing: 0, unavailable: 0, checked: false };
  const byPage = new Map();
  for (const row of rows) { const link = row.merchant_deep_link?.trim(); if (link && !byPage.has(link)) byPage.set(link, null); }
  const links = [...byPage.keys()];
  let next = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next < links.length) {
      const link = links[next++];
      byPage.set(link, await resolvePageImage(link, fetchImpl));
      if (delayMs && next < links.length) await new Promise(resolve => setTimeout(resolve, delayMs)); // shops answer 429 to bursts
    }
  }));
  const pagesPerImage = new Map();
  for (const r of byPage.values()) if (r?.image) pagesPerImage.set(r.image, (pagesPerImage.get(r.image) ?? new Set()).add(r.page));
  let repaired = 0, missing = 0, unavailable = 0;
  for (const row of rows) {
    const r = byPage.get(row.merchant_deep_link?.trim());
    const shared = Boolean(r?.image && pagesPerImage.get(r.image).size > 5);
    // Feed images are known to be gone: an empty value tells awinImages to show the site placeholder.
    row.page_image_url = r?.image && !shared ? r.image : '';
    if (r?.gone || shared) { row.page_unavailable = '1'; unavailable++; }
    if (row.page_image_url) repaired++; else missing++;
  }
  return { repaired, missing, unavailable, checked: true };
}
