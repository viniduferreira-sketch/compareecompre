import { createServerFn } from '@tanstack/react-start';
import { categoryByName } from './category-pages';
import { relatedOffer } from './related-products';
import { searchPublicProducts } from './public-product-search';
import { onePerProduct, priceDropProductKey } from './price-drops';

export type PriceDrop = {
  /** Store + name without size and colour; the page shows one card per key and at most 15 per store. */
  productKey: string;
  id: string; title: string; imageUrl: string | null; store: string; category: string | null; categorySlug: string | null; previousPrice: number; currentPrice: number; dropPercent: number; changedAt: string };

/** One card per product (same store, name without size/colour), at most 15 per store. Mercado Livre products with more than one seller are excluded. Real drops (>=5% in 7 days) from our own price history, joined to visible catalog records whose current price matches. */
export const getPriceDrops = createServerFn({ method: 'GET' }).handler(async (): Promise<PriceDrop[]> => {
  const { blogPublicClient } = await import('./blog-public.server');
  const db = blogPublicClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_PUBLISHABLE_KEY']!);
  const { data, error } = await db.rpc('recent_price_drops', { _min_percent: 5, _days: 7, _max_percent: 70 });
  if (error) throw new Error('Não foi possível ler o histórico de preços.');
  const rows = (data ?? []).slice(0, 500);
  const hits = new Map<string, Awaited<ReturnType<typeof searchPublicProducts>>['hits'][number]>();
  for (let i = 0; i < rows.length; i += 100) {
    const ids = rows.slice(i, i + 100).map(r => `objectID:${JSON.stringify(r.object_id)}`);
    if (!ids.length) continue;
    const result = await searchPublicProducts({ filters: `(${ids.join(' OR ')})`, limit: 100, extraAttributes: ['sellerCount', 'colour'] });
    for (const hit of result.hits) hits.set(hit.objectID, hit);
  }
  const out: PriceDrop[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const hit = hits.get(row.object_id);
    if (!hit || Number(row.drop_percent) > 70 || (hit.source === 'mercadolivre' && Number((hit as { sellerCount?: number }).sellerCount) > 1) || Math.abs(Number(hit.price) - Number(row.current_price)) > 0.01) continue;
    const offer = relatedOffer(hit);
    const key = (hit as { group_key?: string }).group_key || hit.objectID;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ productKey: priceDropProductKey(offer.store, hit.title, (hit as { colour?: string | null }).colour), id: offer.id, title: offer.title, imageUrl: offer.imageUrl, store: offer.store, category: offer.category,
      categorySlug: offer.category ? categoryByName(offer.category)?.slug ?? null : null,
      previousPrice: Number(row.previous_price), currentPrice: Number(row.current_price), dropPercent: Number(row.drop_percent), changedAt: row.changed_at });
  }
  return onePerProduct(out, d => ({ store: d.store, key: d.productKey }), 15);
});
