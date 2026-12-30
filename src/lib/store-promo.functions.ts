import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { chooseStorePromo, couponIsCurrent, storePromoReportSchema, type StorePromo } from './store-promo';
import type { PriceDrop } from './price-drops.functions';
import { couponCode } from './product-code';

// Short per-isolate cache: the drop list is the same for every store page and changes only with syncs.
let dropsCache: { at: number; rows: PriceDrop[] } | null = null;
async function cachedDrops() {
  if (dropsCache && Date.now() - dropsCache.at < 300_000) return dropsCache.rows;
  const { loadPriceDrops } = await import('./price-drops.server');
  const rows = await loadPriceDrops();
  dropsCache = { at: Date.now(), rows };
  return rows;
}

/** Public block for /loja/<slug>: store coupons (by store identifier), else ≥3 price drops, else coupons in other stores. */
export const getStorePromo = createServerFn({ method: 'GET' })
  .inputValidator((data: { slug: string }) => z.object({ slug: z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) }).parse(data))
  .handler(async ({ data }): Promise<StorePromo> => {
    try {
      const [{ readVisibleCoupons }, { storeSlug }] = await Promise.all([import('./coupons.server'), import('./store-pages')]);
      const coupons = (await readVisibleCoupons()).filter((c) => couponIsCurrent(c));
      const own = coupons.filter((c) => c.store_slug === data.slug);
      // The page gets the site's own /ir/cupom/<code> link; the provider, its tracked link and coupon ID stay here.
      const pick = (rows: typeof own) => rows.map(({ id, store, title, description, code, expires_at, last_synced_at }) => ({ id: couponCode(id), store, title, description, code, affiliate_url: `/ir/cupom/${couponCode(id)}`, expires_at, last_synced_at }));
      if (own.length) return chooseStorePromo(pick(own), [], 0);
      const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
      const stores = await db.from('partner_stores').select('merchant_name,name').eq('display_enabled', true);
      if (stores.error) throw new Error('stores');
      const names = new Set((stores.data ?? []).filter((s) => storeSlug(s.name) === data.slug).map((s) => s.merchant_name));
      const drops = names.size ? (await cachedDrops()).filter((d) => names.has(d.merchant)) : [];
      return chooseStorePromo([], drops.map(({ id, title, imageUrl, previousPrice, currentPrice, dropPercent, productType }) => ({ id, title, imageUrl, previousPrice, currentPrice, dropPercent, productType })), coupons.length);
    } catch (error) {
      console.error('Store promo failed', error instanceof Error ? error.message : error);
      return { kind: 'none' };
    }
  });

export const getStorePromoClickReport = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const role = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
    if (role.error || !role.data) throw new Error('Acesso restrito ao administrador.');
    const { data, error } = await context.supabase.rpc('store_promo_click_report');
    if (error) throw new Error('Não foi possível consultar os cliques do bloco das lojas.');
    return storePromoReportSchema.parse(data);
  });
