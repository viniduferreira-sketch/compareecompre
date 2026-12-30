import type { FacetCount } from './listing-search';

/** A store only gets a category banner with at least this many products in that category. */
export const BANNER_MIN_PRODUCTS = 15;
export const BANNER_MAX_STORES = 3;
export const SUBCATEGORY_ROW_LIMIT = 8;

export type BannerPhoto = { url: string; alt: string };
export type StoreBannerCandidate = { store: string; count: number; topType: string | null; photos: BannerPhoto[]; maxDiscount: number | null; latestSync: string | null };

/** Banner discounts below this are not worth headlining; above the suspicious-price ceiling they are not trusted. */
export const BANNER_MIN_DISCOUNT = 5;
export const BANNER_MAX_DISCOUNT = 70;
/** Highest real discount (same price vs original price rule as the card badges), or null when none is reliable. */
export function bannerDiscount(hits: Array<{ price?: number | null; originalPrice?: number | null }>): number | null {
  let best = 0;
  for (const h of hits) {
    const price = Number(h.price), original = Number(h.originalPrice);
    if (!(price > 0) || !(original > price)) continue;
    const pct = Math.round((1 - price / original) * 100);
    if (pct <= BANNER_MAX_DISCOUNT && pct > best) best = pct;
  }
  return best >= BANNER_MIN_DISCOUNT ? best : null;
}
export function latestTimestamp(values: Array<string | null | undefined>): string | null {
  let best: string | null = null, bestMs = -Infinity;
  for (const v of values) { const ms = v ? Date.parse(v) : NaN; if (Number.isFinite(ms) && ms > bestMs) { bestMs = ms; best = v!; } }
  return best;
}
/** "AB" initials for the partner seal. */
export function storeInitials(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}\s&]/gu, ' ').split(/\s+/).filter(Boolean);
  return ((words.length > 1 ? words[0]![0]! + words[1]![0]! : (words[0] ?? '?').slice(0, 2)) || '?').toUpperCase();
}

export function qualifyingStores(stores: FacetCount[]): FacetCount[] {
  return [...stores].filter(s => s.count >= BANNER_MIN_PRODUCTS).sort((a, b) => b.count - a.count).slice(0, BANNER_MAX_STORES);
}

/** Facet values like "Kabum BR" read as "Kabum" in banner copy. */
export const storeDisplayName = (store: string) => store.replace(/\s+BR$/i, '').trim() || store;

export function firstSentence(text: string): string {
  const clean = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
  const match = clean.match(/^.+?[.!?](?=\s|$)/);
  return (match?.[0] ?? clean).trim();
}

export type GeneratedStoreBanner = { eyebrow: string; title: string; description: string; buttonLabel: string; href: string };
export function storeBannerCopy(candidate: StoreBannerCandidate, categoryLabel: string): GeneratedStoreBanner {
  const name = storeDisplayName(candidate.store);
  return {
    eyebrow: `OFERTAS EM ${categoryLabel.toUpperCase()}`,
    title: candidate.maxDiscount ? `${candidate.topType ?? categoryLabel} com até ${candidate.maxDiscount}% de desconto` : `${candidate.topType ?? categoryLabel} na ${name}`,
    description: `Veja produtos populares da ${name} e compare preços antes de escolher.`,
    buttonLabel: `Ver ofertas da ${name}`,
    href: `/lojas-monitoradas?loja=${encodeURIComponent(candidate.store)}`,
  };
}
export function genericBannerCopy(categoryLabel: string, introduction: string) {
  return {
    eyebrow: `OFERTAS EM ${categoryLabel.toUpperCase()}`,
    title: `Compare preços em ${categoryLabel} e economize`,
    description: firstSentence(introduction),
    buttonLabel: `Ver ofertas em ${categoryLabel}`,
  };
}
