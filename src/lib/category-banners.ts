import type { FacetCount } from './listing-search';

/** A store only gets a category banner with at least this many products in that category. */
export const BANNER_MIN_PRODUCTS = 15;
export const BANNER_MAX_STORES = 3;
export const SUBCATEGORY_ROW_LIMIT = 8;

export type StoreBannerCandidate = { store: string; count: number; topType: string | null; imageUrl: string | null; imageAlt: string | null };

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
    eyebrow: `COMPRE NA ${name.toUpperCase()}`,
    title: `${candidate.topType ?? categoryLabel} na ${name}`,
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
