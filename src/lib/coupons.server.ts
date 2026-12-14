import { storeSlug } from './store-pages';

/** Currently valid, authorized coupons from display-enabled stores (or stores outside the registry), each linked to its store page by network + merchant identifier. */
export async function readVisibleCoupons() {
  const { blogPublicClient } = await import('./blog-public.server');
  const supabase = blogPublicClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_PUBLISHABLE_KEY']!);
  const now = new Date().toISOString();
  const { data, error } = await supabase.from('partner_coupons')
    .select('id,source,merchant_id,store,logo_url,title,description,code,affiliate_url,starts_at,expires_at,last_synced_at')
    .eq('status', 'active').or(`starts_at.is.null,starts_at.lte.${now}`).or(`expires_at.is.null,expires_at.gt.${now}`)
    .order('last_synced_at', { ascending: false });
  if (error) { console.error('Coupon read failed', error.code, error.message); throw new Error('Não foi possível carregar os cupons. Tente novamente.'); }
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const stores = await db.from('partner_stores').select('network,external_id,merchant_name,name,display_enabled');
  if (stores.error) throw new Error('Não foi possível confirmar a visibilidade das lojas.');
  const rows = stores.data ?? [];
  return (data ?? []).flatMap((coupon) => {
    if (rows.some((s) => !s.display_enabled && s.network === coupon.source && s.merchant_name === coupon.store)) return [];
    const store = rows.find((s) => s.display_enabled && s.network === coupon.source && s.external_id === coupon.merchant_id);
    return [{ ...coupon, store_slug: store ? storeSlug(store.name) : null }];
  });
}

/** True while at least one coupon is valid and shown; one cheap count when there is none. */
export async function hasVisibleCoupons() {
  const { blogPublicClient } = await import('./blog-public.server');
  const supabase = blogPublicClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_PUBLISHABLE_KEY']!);
  const now = new Date().toISOString();
  const { count, error } = await supabase.from('partner_coupons').select('id', { count: 'exact', head: true })
    .eq('status', 'active').or(`starts_at.is.null,starts_at.lte.${now}`).or(`expires_at.is.null,expires_at.gt.${now}`);
  if (error) throw new Error('Não foi possível conferir os cupons.');
  if (!count) return false;
  return (await readVisibleCoupons()).length > 0;
}
