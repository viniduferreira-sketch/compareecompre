import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { toObjectId } from './product-code';

export type PublicPilotOffer = {
  itemId: string; sellerNickname: string; sellerSales: number | null; reputationLevel: string; officialStore: boolean; mercadoLider: string | null;
  price: number; freeShipping: boolean; affiliateUrl: string; verifiedAt: string;
};

/** Public: up to three Mercado Livre offers verified in the last 24 h (none while the pilot is off). */
export const getPilotOffers = createServerFn({ method: 'GET' })
  .inputValidator((input: { objectId: string }) => z.object({ objectId: z.string().min(1).max(260) }).parse(input))
  .handler(async ({ data }): Promise<PublicPilotOffer[]> => {
    const key = process.env['SUPABASE_PUBLISHABLE_KEY'], url = process.env['SUPABASE_URL'];
    if (!key || !url) return [];
    const db = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } } });
    const { data: rows, error } = await db.rpc('ml_pilot_public_offers', { _object_id: toObjectId(data.objectId) });
    if (error) { console.error('ML pilot offers unavailable', error.message); return []; }
    return (rows ?? []).map(row => ({ itemId: row.item_id, sellerNickname: row.seller_nickname, sellerSales: row.seller_sales, reputationLevel: row.reputation_level, officialStore: row.official_store,
      mercadoLider: row.mercado_lider, price: Number(row.price), freeShipping: row.free_shipping, affiliateUrl: row.affiliate_url, verifiedAt: row.verified_at }));
  });

async function assertAdmin(context: { supabase: ReturnType<typeof createClient<Database>>; userId: string }) {
  const role = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
  if (role.error || !role.data) throw new Error('Acesso restrito ao administrador.');
}

export const getPilotStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  setResponseHeader('Cache-Control', 'no-store');
  await assertAdmin(context as never);
  const db = context.supabase;
  const since6h = new Date(Date.now() - 6 * 3_600_000).toISOString();
  const fresh = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const count = async (build: (q: any) => any) => { const { count: n } = await build(db.from('ml_pilot_products').select('object_id', { count: 'exact', head: true }).eq('active', true).eq('stage', 'included')); return n ?? 0; };
  const [settings, active, matched, noMatch, pending, offers, runs] = await Promise.all([
    db.from('ml_pilot_settings').select('enabled,backoff_until,roster_refreshed_at,updated_at').eq('singleton', true).maybeSingle(),
    count(q => q), count(q => q.eq('match_status', 'matched')), count(q => q.eq('match_status', 'no_match')), count(q => q.in('match_status', ['pending', 'error'])),
    db.from('ml_pilot_offers').select('id', { count: 'exact', head: true }).gte('verified_at', fresh),
    db.from('ml_pilot_runs').select('search_calls,items_calls,user_calls,rate_limited,products,started_at').gte('started_at', since6h).limit(1000),
  ]);
  const recent = runs.data ?? [];
  const sum = (key: 'search_calls' | 'items_calls' | 'user_calls' | 'rate_limited' | 'products') => recent.reduce((n, run) => n + run[key], 0);
  return {
    enabled: settings.data?.enabled ?? false, backoffUntil: settings.data?.backoff_until ?? null, rosterAt: settings.data?.roster_refreshed_at ?? null,
    active, matched, noMatch, pending, offers: offers.count ?? 0,
    calls6h: sum('search_calls') + sum('items_calls') + sum('user_calls'), rateLimited6h: sum('rate_limited'), products6h: sum('products'),
    lastRunAt: recent.reduce<string | null>((last, run) => !last || run.started_at > last ? run.started_at : last, null),
  };
});

export const setPilotEnabled = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { enabled: boolean }) => z.object({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'no-store');
    await assertAdmin(context as never);
    const { error } = await context.supabase.from('ml_pilot_settings').update({ enabled: data.enabled, updated_at: new Date().toISOString(), updated_by: context.userId }).eq('singleton', true);
    if (error) throw new Error('Não foi possível alterar o piloto.');
    return { enabled: data.enabled };
  });
