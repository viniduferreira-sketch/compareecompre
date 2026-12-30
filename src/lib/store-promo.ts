import { z } from 'zod';

/** Coupon shown in the store-page block; linked to the store by network + merchant identifier, never by name. */
export type StorePromoCoupon = { id: string; source?: string | undefined; store: string; title: string; description: string | null; code: string; affiliate_url: string; expires_at: string | null; last_synced_at: string };
export type StorePromoDrop = { id: string; title: string; imageUrl: string | null; previousPrice: number; currentPrice: number; dropPercent: number; productType?: string | null };
export type StorePromo =
  | { kind: 'coupons'; coupons: StorePromoCoupon[]; total: number }
  | { kind: 'drops'; count: number; examples: StorePromoDrop[] }
  | { kind: 'generic'; otherCoupons: number }
  | { kind: 'none' };

export const STORE_PROMO_COUPONS = 3;
export const STORE_PROMO_MIN_DROPS = 3;

/** Version 1 (store coupons) wins over version 2 (at least 3 price drops), which wins over version 3 (coupons elsewhere). */
export function chooseStorePromo(storeCoupons: StorePromoCoupon[], drops: StorePromoDrop[], otherCoupons: number): StorePromo {
  if (storeCoupons.length) return { kind: 'coupons', coupons: storeCoupons.slice(0, STORE_PROMO_COUPONS), total: storeCoupons.length };
  if (drops.length >= STORE_PROMO_MIN_DROPS) return { kind: 'drops', count: drops.length, examples: diverseExamples(drops, 3) };
  if (otherCoupons > 0) return { kind: 'generic', otherCoupons };
  return { kind: 'none' };
}

/** Up to `n` examples in input order (largest drop first), preferring different product types; repeats a type only to fill. */
export function diverseExamples<T extends { productType?: string | null }>(items: T[], n: number): T[] {
  const picked: T[] = [], types = new Set<string>();
  for (const item of items) {
    if (picked.length >= n) break;
    const type = item.productType?.trim().toLocaleLowerCase('pt-BR');
    if (type && types.has(type)) continue;
    if (type) types.add(type);
    picked.push(item);
  }
  for (const item of items) { if (picked.length >= n) break; if (!picked.includes(item)) picked.push(item); }
  return picked;
}

/** Chip label: percentage or reais from the coupon text, "Frete grátis" when it is the benefit, otherwise "Cupom". */
export function couponBadge(title: string, description?: string | null) {
  const text = `${title} ${description ?? ''}`;
  const pct = text.match(/(\d{1,3}(?:[.,]\d+)?)\s*%/);
  if (pct?.[1]) return `${pct[1].replace('.', ',')}%`;
  const brl = text.match(/R\$\s*(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{2}))?/i);
  if (brl?.[1]) return `R$ ${brl[1]}${brl[2] && brl[2] !== '00' ? `,${brl[2]}` : ''}`;
  if (/frete\s+gr[aá]tis/i.test(text)) return 'Frete grátis';
  return 'Cupom';
}

/** Same rule as public coupon reads: started, not expired (dates the store did not inform are open). */
export function couponIsCurrent(c: { starts_at?: string | null; expires_at: string | null }, now = Date.now()) {
  const start = c.starts_at ? Date.parse(c.starts_at) : null, end = c.expires_at ? Date.parse(c.expires_at) : null;
  return (start === null || (Number.isFinite(start) && start <= now)) && (end === null || (Number.isFinite(end) && end > now));
}

const tz = { timeZone: 'America/Sao_Paulo' } as const;
export function couponValidity(expiresAt: string | null) {
  return expiresAt ? `Válido até ${new Date(expiresAt).toLocaleDateString('pt-BR', tz)}` : 'Validade não informada';
}
/** "Verificado em dd/mm hh:mm", São Paulo time. */
export function couponVerified(syncedAt: string) {
  const d = new Date(syncedAt);
  const date = d.toLocaleDateString('pt-BR', { ...tz, day: '2-digit', month: '2-digit' });
  const time = d.toLocaleTimeString('pt-BR', { ...tz, hour: '2-digit', minute: '2-digit' });
  return `Verificado em ${date} ${time}`;
}

export const storePromoClickSchema = z.object({
  placement: z.enum(['loja_cupom', 'loja_quedas', 'loja_generico']),
  store_slug: z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  action: z.enum(['ir_para_loja', 'copiar_codigo', 'ver_cupons', 'ver_produto', 'ver_quedas', 'ver_cupons_outras']),
  device: z.enum(['mobile', 'desktop']),
}).strict();
export type StorePromoClick = z.infer<typeof storePromoClickSchema>;

/** Anonymous, nonblocking: no cookies, storage, IP or user-agent; failures never affect navigation. */
export function recordStorePromoClick(placement: StorePromoClick['placement'], storeSlug: string, action: StorePromoClick['action']) {
  try {
    const parsed = storePromoClickSchema.safeParse({ placement, store_slug: storeSlug, action, device: window.matchMedia('(max-width: 767px)').matches ? 'mobile' : 'desktop' });
    if (!parsed.success) return;
    const body = JSON.stringify(parsed.data);
    if (navigator.sendBeacon?.('/api/public/store-promo-click', new Blob([body], { type: 'application/json' }))) return;
    void fetch('/api/public/store-promo-click', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true, credentials: 'omit' }).catch(() => {});
  } catch { /* Measurement must never block a click. */ }
}

const bucket = z.array(z.object({ label: z.string(), count: z.number() }));
export const storePromoReportSchema = z.object({
  today: z.number(), days7: z.number(), days30: z.number(), placements: bucket, actions: bucket,
  stores: z.array(z.object({ store_slug: z.string(), cupom: z.number(), quedas: z.number(), generico: z.number(), total: z.number() })),
});
