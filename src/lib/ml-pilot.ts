/**
 * Mercado Livre EAN offer pilot: pure rules shared by the sync routine, the product page and tests.
 * Offers live in their own table (never in the search index); see ml-pilot.server.ts.
 */
import { AFFILIATE_PARAMS } from './search-offers.functions';

export const ML_PILOT_DEPARTMENTS = ['Celulares', 'Eletrônicos'] as const;
export const ML_PILOT_CONFIG = {
  maxOffers: 3,
  minMedianRatio: 0.6,
  refreshHours: 6,
  hideAfterHours: 24,
  noMatchRetryDays: 7,
  errorRetryMinutes: 30,
  callsPerSecond: 20,
  /** Only green reputation earns affiliate commission (official stores / MercadoLíder without green are excluded). */
  greenLevel: '5_green',
} as const;

/** GTIN with a valid check digit, padded to 14 digits. */
export function validGtin(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const digits = String(value).replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 14 || /^0+$/.test(digits)) return null;
  const padded = digits.padStart(14, '0');
  let sum = 0;
  for (let i = 0; i < 13; i += 1) sum += Number(padded[i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(padded[13]) ? padded : null;
}

/** Identifiers to try in the ML catalog, most common first: EAN-13, GTIN-14, then UPC-12 (leading zeros normalized). */
export function gtinCandidates(gtin: string): string[] {
  const padded = validGtin(gtin);
  if (!padded) return [];
  const stripped = padded.replace(/^0+/, '');
  const out: string[] = [];
  if (stripped.length <= 13) out.push(stripped.padStart(13, '0'));
  out.push(padded);
  if (stripped.length <= 12) out.push(stripped.padStart(12, '0'));
  return [...new Set(out)];
}

export type MlCatalogItem = {
  item_id: string; seller_id: number; price: number; currency_id?: string; condition?: string;
  official_store_id?: number | null; shipping?: { free_shipping?: boolean } | null;
};
export type MlSeller = { seller_id: number; nickname: string; level_id: string | null; power_seller_status: string | null; sales?: number | null };
export type PilotOffer = {
  catalog_product_id: string; item_id: string; seller_id: number; seller_nickname: string; seller_sales: number | null; reputation_level: string;
  official_store: boolean; mercado_lider: string | null; price: number; free_shipping: boolean; affiliate_url: string;
};

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Link to this exact seller's listing on the catalog page, with our affiliate tracking. */
export function pilotAffiliateUrl(catalogProductId: string, itemId: string) {
  return `https://www.mercadolivre.com.br/p/${encodeURIComponent(catalogProductId)}?pdp_filters=item_id:${encodeURIComponent(itemId)}&${AFFILIATE_PARAMS}`;
}

/** Sellers whose reputation must be looked up before selecting (new BRL offers only). */
export function newOffers(items: MlCatalogItem[]) {
  return items.filter(item => item.condition === 'new' && (item.currency_id ?? 'BRL') === 'BRL' && Number.isFinite(item.price) && item.price > 0);
}

/**
 * New, active (listed) offers from green-reputation sellers, at least 60% of the median price of all new offers
 * of the product, one per seller, the three cheapest. The page's own Mercado Livre listing is never repeated.
 */
export function selectPilotOffers(catalogProductId: string, items: MlCatalogItem[], sellers: Map<number, MlSeller>, excludeItemId?: string | null): PilotOffer[] {
  const fresh = newOffers(items);
  const mid = median(fresh.map(item => item.price));
  if (mid === null) return [];
  const floor = mid * ML_PILOT_CONFIG.minMedianRatio;
  const bySeller = new Map<number, PilotOffer>();
  for (const item of fresh) {
    if (item.price < floor || item.item_id === excludeItemId) continue;
    const seller = sellers.get(item.seller_id);
    if (!seller || seller.level_id !== ML_PILOT_CONFIG.greenLevel) continue;
    const offer: PilotOffer = {
      catalog_product_id: catalogProductId, item_id: item.item_id, seller_id: item.seller_id, seller_nickname: seller.nickname, seller_sales: seller.sales ?? null,
      reputation_level: seller.level_id, official_store: Boolean(item.official_store_id), mercado_lider: seller.power_seller_status || null,
      price: item.price, free_shipping: Boolean(item.shipping?.free_shipping), affiliate_url: pilotAffiliateUrl(catalogProductId, item.item_id),
    };
    const current = bySeller.get(item.seller_id);
    if (!current || offer.price < current.price) bySeller.set(item.seller_id, offer);
  }
  return [...bySeller.values()].sort((a, b) => a.price - b.price || a.item_id.localeCompare(b.item_id)).slice(0, ML_PILOT_CONFIG.maxOffers);
}

const LIDER: Record<string, string> = { platinum: 'MercadoLíder Platinum', gold: 'MercadoLíder Gold', silver: 'MercadoLíder' };
export const mercadoLiderLabel = (status: string | null | undefined) => (status ? LIDER[status] ?? 'MercadoLíder' : null);

/** Seller name shown to visitors: the real nickname only for official stores and MercadoLíder; generic otherwise. */
export function pilotSellerName(offer: { seller_nickname: string; official_store: boolean; mercado_lider: string | null }): string {
  return offer.official_store || offer.mercado_lider ? offer.seller_nickname : 'Vendedor do Mercado Livre';
}

/** How much the cheapest listed offer beats the page's main offer, or null when there is no real difference. */
export function savingsVsMain(cheapest: number, mainPrice: number | null | undefined): { diff: number; pct: number } | null {
  if (!mainPrice || mainPrice <= 0 || cheapest >= mainPrice) return null;
  const pct = Math.round((1 - cheapest / mainPrice) * 100);
  return pct >= 1 ? { diff: mainPrice - cheapest, pct } : null;
}

/** "verificado há X" in Portuguese, from minutes to days. */
export function verifiedAgo(iso: string | null | undefined, now = Date.now()): string | null {
  const at = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(at)) return null;
  const minutes = Math.max(0, Math.round((now - at) / 60000));
  if (minutes < 1) return 'verificado agora';
  if (minutes < 60) return `verificado há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `verificado há ${hours} h`;
  const days = Math.floor(hours / 24);
  return `verificado há ${days} ${days === 1 ? 'dia' : 'dias'}`;
}
