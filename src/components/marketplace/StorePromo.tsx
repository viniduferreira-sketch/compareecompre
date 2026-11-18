import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowRight, Check, Copy, ExternalLink, Ticket, TrendingDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/components/marketplace/ProductImage';
import { formatBRL } from '@/components/marketplace/OfferCard';
import { recordOutboundClick } from '@/lib/outbound-clicks';
import { couponValidity, couponVerified, recordStorePromoClick, type StorePromo, type StorePromoCoupon } from '@/lib/store-promo';

function PromoCoupon({ coupon, slug }: { coupon: StorePromoCoupon; slug: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return <li className="flex min-w-0 flex-col rounded-md border border-border bg-card p-3 sm:p-4">
    <p className="line-clamp-2 break-words text-sm font-semibold leading-5 md:min-h-10">{coupon.title}</p>
    <p className={`mt-1 line-clamp-1 text-xs text-muted-foreground md:min-h-4 ${coupon.description ? '' : 'hidden md:block'}`}>{coupon.description ?? ''}</p>
    <div className="mt-3 flex items-center justify-between gap-2 rounded-md border border-dashed border-primary/40 bg-primary/5 px-3 py-2">
      <code className="min-w-0 truncate text-sm font-bold text-primary" title={coupon.code}>{coupon.code}</code>
      <Button size="sm" variant="outline" className="h-9 shrink-0 px-2.5 text-xs" aria-label={`Copiar código ${coupon.code}`} onClick={async () => {
        recordStorePromoClick('loja_cupom', slug, 'copiar_codigo');
        try { await navigator.clipboard.writeText(coupon.code); setState('copied'); } catch { setState('failed'); }
      }}>{state === 'copied' ? <Check className="size-4" /> : <Copy className="size-4" />}{state === 'copied' ? 'Copiado!' : state === 'failed' ? 'Copie o código' : 'Copiar código'}</Button>
    </div>
    <span role="status" className="sr-only">{state === 'copied' ? `Código ${coupon.code} copiado` : state === 'failed' ? 'Não foi possível copiar; selecione o código.' : ''}</span>
    <p className="mt-2 text-xs text-muted-foreground">{couponValidity(coupon.expires_at)} · {couponVerified(coupon.last_synced_at)}</p>
    <Button asChild size="sm" className="mt-3 w-full"><a href={coupon.affiliate_url} target="_blank" rel="sponsored nofollow noopener noreferrer" onClick={() => {
      recordStorePromoClick('loja_cupom', slug, 'ir_para_loja');
      recordOutboundClick({ id: coupon.id, source: coupon.source, store: coupon.store, title: coupon.title }, 'loja_cupom');
    }}>Ir para a loja<ExternalLink className="size-4" /></a></Button>
  </li>;
}

/** Native promo block between the store header and its product list; rendered in the initial HTML. */
export function StorePromoBlock({ promo, slug, storeName }: { promo: StorePromo; slug: string; storeName: string }) {
  if (promo.kind === 'none') return null;
  if (promo.kind === 'generic') return <section aria-label="Cupons em outras lojas" className="mx-auto max-w-7xl px-5 pt-5 lg:px-8">
    <p className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-primary/25 bg-primary/5 px-4 py-2 text-sm">
      <Ticket className="size-4 shrink-0 text-primary" aria-hidden />
      <span className="font-semibold">{promo.otherCoupons.toLocaleString('pt-BR')} {promo.otherCoupons === 1 ? 'cupom ativo' : 'cupons ativos'} em outras lojas</span>
      <Link to="/cupons" onClick={() => recordStorePromoClick('loja_generico', slug, 'ver_cupons_outras')} className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline">Ver cupons<ArrowRight className="size-4" /></Link>
    </p>
  </section>;
  if (promo.kind === 'coupons') return <section aria-labelledby="store-promo-heading" className="mx-auto max-w-7xl px-5 pt-6 lg:px-8">
    <div className="rounded-lg border border-primary/25 bg-primary/5 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id="store-promo-heading" className="flex items-center gap-2 text-lg font-bold"><Ticket className="size-5 text-primary" aria-hidden />Cupons da {storeName}</h2>
        <Link to="/cupons" search={{ loja: slug }} onClick={() => recordStorePromoClick('loja_cupom', slug, 'ver_cupons')} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">Ver todos os cupons desta loja{promo.total > promo.coupons.length ? ` (${promo.total})` : ''}<ArrowRight className="size-4" /></Link>
      </div>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">{promo.coupons.map(c => <PromoCoupon key={c.id} coupon={c} slug={slug} />)}</ul>
      <p className="mt-3 text-xs text-muted-foreground">Links de afiliado: podemos receber comissão, sem custo adicional para você. Condições definidas pela loja.</p>
    </div>
  </section>;
  return <section aria-labelledby="store-promo-heading" className="mx-auto max-w-7xl px-5 pt-6 lg:px-8">
    <div className="rounded-lg border border-primary/25 bg-primary/5 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id="store-promo-heading" className="flex items-center gap-2 text-lg font-bold"><TrendingDown className="size-5 text-primary" aria-hidden />{storeName}: {promo.count} quedas de preço nos últimos 7 dias</h2>
        <Link to="/quedas-de-preco" search={{ loja: slug }} onClick={() => recordStorePromoClick('loja_quedas', slug, 'ver_quedas')} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">Ver todas as quedas desta loja<ArrowRight className="size-4" /></Link>
      </div>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">{promo.examples.map(d => <li key={d.id} className="min-w-0">
        <Link to="/produto/$id" params={{ id: d.id }} onClick={() => recordStorePromoClick('loja_quedas', slug, 'ver_produto')} className="flex h-full min-w-0 items-center gap-3 rounded-md border border-border bg-card p-3 hover:border-primary/40">
          <span className="relative size-20 shrink-0"><ProductImage src={d.imageUrl} alt={d.title} loading="lazy" width={80} height={80} className="size-20 object-contain" placeholderClassName="bg-card" /></span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-sm font-medium leading-5">{d.title}</span>
            <span className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">Antes <span className="line-through">{formatBRL(d.previousPrice)}</span></span>
            <span className="flex flex-wrap items-baseline gap-x-2"><span className="font-display text-lg font-bold">{formatBRL(d.currentPrice)}</span><span className="rounded-full bg-savings px-1.5 py-0.5 text-xs font-bold text-savings-foreground">-{d.dropPercent.toLocaleString('pt-BR')}%</span></span>
          </span>
        </Link></li>)}</ul>
      <p className="mt-3 text-xs text-muted-foreground">Queda medida pelo nosso histórico de preços. Confira o valor final no site da loja.</p>
    </div>
  </section>;
}
