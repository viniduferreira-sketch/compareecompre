import { createServerFn } from '@tanstack/react-start';

export type PriceDrop = {
  /** Store + name without size and colour; the page shows one card per key and at most 15 per store. */
  productKey: string;
  /** Raw catalog store name (merchant), matched against a store page's search names. */
  merchant: string;
  /** Site product type (falls back to the partner type); used to vary store-block examples. */
  productType: string | null;
  last_synced_at?: string | undefined;
  id: string; title: string; imageUrl: string | null; store: string; category: string | null; categorySlug: string | null; previousPrice: number; currentPrice: number; dropPercent: number; changedAt: string };

/** One card per product (same store, name without size/colour), at most 15 per store. Mercado Livre products with more than one seller are excluded. Real drops (>=5% in 7 days) from our own price history, joined to visible catalog records whose current price matches. */
export const getPriceDrops = createServerFn({ method: 'GET' }).handler(async (): Promise<PriceDrop[]> => {
  const { loadPriceDrops } = await import('./price-drops.server');
  return loadPriceDrops();
});
