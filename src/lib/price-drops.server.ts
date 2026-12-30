import { productNetwork, toObjectId } from './product-code';
import { relatedOffer } from './related-products';
import { categoryByName } from './category-pages';
import { searchPublicProducts } from './public-product-search';
import { onePerProduct, priceDropProductKey } from './price-drops';
import type { PriceDrop } from './price-drops.functions';

/** Shared by /quedas-de-preco and the store-page block so both apply exactly the same rule. */
let lastGood: PriceDrop[] = [];

/** Never throws: a slow or failed history read falls back to the last good list (or none), so pages still render. */
export async function loadPriceDrops(): Promise<PriceDrop[]> {
  try {
    const drops = await Promise.race([readPriceDrops(), new Promise<never>((_, reject) => setTimeout(() => reject(new Error('tempo esgotado')), 8000))]);
    lastGood = drops;
    return drops;
  } catch (error) {
    console.error('Quedas de preço indisponíveis; usando última lista conhecida', error);
    return lastGood;
  }
}

async function readPriceDrops(): Promise<PriceDrop[]> {
  const { blogPublicClient } = await import('./blog-public.server');
  const db = blogPublicClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_PUBLISHABLE_KEY']!);
  // Hourly precomputed list (refresh_price_drops_cache); the live calculation is only a fallback when it is empty.
  const cached = await db.from('price_drops_cache').select('object_id, store, previous_price, current_price, drop_percent, changed_at').order('drop_percent', { ascending: false }).limit(500);
  let { data, error } = cached.error || !cached.data?.length
    ? await db.rpc('recent_price_drops', { _min_percent: 5, _days: 7, _max_percent: 70 })
    : cached;
  if (error) throw new Error(`Não foi possível ler o histórico de preços: ${error.message}`);
  const rows = (data ?? []).slice(0, 500);
  const hits = new Map<string, Awaited<ReturnType<typeof searchPublicProducts>>['hits'][number]>();
  for (let i = 0; i < rows.length; i += 100) {
    const ids = rows.slice(i, i + 100).map(r => `objectID:${JSON.stringify(r.object_id)}`);
    if (!ids.length) continue;
    const result = await searchPublicProducts({ filters: `(${ids.join(' OR ')}) AND NOT image_missing:true`, limit: 100, extraAttributes: ['sellerCount', 'colour', 'site_type'] });
    // Public search answers with the site's own product codes; the price history is keyed by internal IDs.
    for (const hit of result.hits) hits.set(toObjectId(hit.objectID), hit);
  }
  const out: PriceDrop[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const hit = hits.get(row.object_id);
    if (!hit || Number(row.drop_percent) > 70 || (productNetwork(toObjectId(hit.objectID)) === 'mercadolivre' && Number((hit as { sellerCount?: number }).sellerCount) > 1) || Math.abs(Number(hit.price) - Number(row.current_price)) > 0.01) continue;
    const offer = relatedOffer(hit);
    const key = (hit as { group_key?: string }).group_key || hit.objectID;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ merchant: hit.store ?? hit.merchant_name ?? offer.store, productType: (hit as { site_type?: string | null }).site_type ?? hit.productType ?? null, productKey: priceDropProductKey(offer.store, hit.title, (hit as { colour?: string | null }).colour), id: offer.id, title: offer.title, imageUrl: offer.imageUrl, store: offer.store, category: offer.category,
      categorySlug: offer.category ? categoryByName(offer.category)?.slug ?? null : null,
      ...(offer.last_synced_at ? { last_synced_at: offer.last_synced_at } : {}),
      previousPrice: Number(row.previous_price), currentPrice: Number(row.current_price), dropPercent: Number(row.drop_percent), changedAt: row.changed_at });
  }
  return onePerProduct(out, d => ({ store: d.store, key: d.productKey }), 15);
}
