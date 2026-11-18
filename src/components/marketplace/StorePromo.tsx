import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, Ticket, TrendingDown } from 'lucide-react';
import { ProductImage } from '@/components/marketplace/ProductImage';
import { formatBRL } from '@/components/marketplace/OfferCard';
import { recordOutboundClick } from '@/lib/outbound-clicks';
import { couponBadge, couponValidity, couponVerified, recordStorePromoClick, type StorePromo, type StorePromoCoupon } from '@/lib/store-promo';

function PromoCoupon({ coupon, slug, className }: { coupon: StorePromoCoupon; slug: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const details = [coupon.title, coupon.description, couponValidity(coupon.expires_at), couponVerified(coupon.last_synced_at)].filter(Boolean).join(' · ');
  return <li className={`min-w-0 ${className ?? ''}`}>
    <a href={coupon.affiliate_url} target="_blank" rel="sponsored nofollow noopener noreferrer" title={details} aria-label={`${couponBadge(coupon.title, coupon.description)}: copiar o código ${coupon.code} e abrir a loja. ${details}`}
      className="flex h-7 min-w-0 items-center gap-1.5 rounded-md md:h-8 border border-dashed border-primary/45 bg-card pl-1 pr-2 text-xs hover:border-primary"
      onClick={() => {
        recordStorePromoClick('loja_cupom', slug, 'ir_para_loja');
        recordOutboundClick({ id: coupon.id, source: coupon.source, store: coupon.store, title: coupon.title }, 'loja_cupom');
        void navigator.clipboard?.writeText(coupon.code).then(() => {
          setCopied(true);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => setCopied(false), 2000);
        }).catch(() => {});
      }}>
      <span className="shrink-0 rounded bg-primary px-1.5 py-0.5 text-[11px] font-bold leading-4 text-primary-foreground">{couponBadge(coupon.title, coupon.description)}</span>
      {copied ? <span className="flex min-w-0 flex-1 items-center gap-1 font-semibold text-primary"><Check className="size-3.5 shrink-0" aria-hidden /><span className="truncate">Código copiado</span></span>
        : <><code className="min-w-0 flex-1 truncate font-mono font-bold text-foreground">{coupon.code}</code><Copy className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /></>}
    </a>
    <span role="status" className="sr-only">{copied ? `Código ${coupon.code} copiado` : ''}</span>
  </li>;
}

const headLink = 'relative inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-primary hover:underline after:absolute after:-inset-x-2 after:-inset-y-2.5';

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
  if (promo.kind === 'coupons') return <section aria-labelledby="store-promo-heading" className="mx-auto max-w-7xl px-5 pt-4 lg:px-8">
    <div className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="store-promo-heading" className="flex min-w-0 items-center gap-1.5 text-sm font-bold"><Ticket className="size-4 shrink-0 text-primary" aria-hidden /><span className="truncate">Cupons da {storeName}</span></h2>
        <Link to="/cupons" search={{ loja: slug }} onClick={() => recordStorePromoClick('loja_cupom', slug, 'ver_cupons')} className={headLink}>Ver todos ({promo.total})<ArrowRight className="size-3.5" /></Link>
      </div>
      <ul className="mt-1.5 grid grid-cols-2 gap-1.5 md:mt-2 md:grid-cols-3">{promo.coupons.map(c => <PromoCoupon key={c.id} coupon={c} slug={slug} />)}</ul>
      <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground md:truncate"><span className="hidden md:inline">Clique para copiar o código e abrir a loja · </span>Links de afiliado: podemos receber comissão<span className="hidden md:inline">, sem custo para você</span>.</p>
    </div>
  </section>;
  return <section aria-labelledby="store-promo-heading" className="mx-auto max-w-7xl px-5 pt-4 lg:px-8">
    <div className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="store-promo-heading" className="flex min-w-0 items-center gap-1.5 text-sm font-bold"><TrendingDown className="size-4 shrink-0 text-primary" aria-hidden /><span className="line-clamp-2 md:truncate">{storeName}: {promo.count} quedas de preço nos últimos 7 dias</span></h2>
        <Link to="/quedas-de-preco" search={{ loja: slug }} onClick={() => recordStorePromoClick('loja_quedas', slug, 'ver_quedas')} className={headLink}>Ver todas<ArrowRight className="size-3.5" /></Link>
      </div>
      <ul className="mt-1.5 grid grid-cols-2 gap-1.5 md:grid-cols-3">{promo.examples.map((d, i) => <li key={d.id} className={`min-w-0 ${i === 2 ? 'hidden md:block' : ''}`}>
        <Link to="/produto/$id" params={{ id: d.id }} title={d.title} onClick={() => recordStorePromoClick('loja_quedas', slug, 'ver_produto')} className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-card p-1.5 hover:border-primary/40 md:p-1">
          <span className="size-10 shrink-0"><ProductImage src={d.imageUrl} alt="" loading="lazy" width={40} height={40} className="size-10 object-contain" placeholderClassName="bg-card" /></span>
          <span className="min-w-0 flex-1 leading-4">
            <span className="block truncate text-xs font-medium">{d.title}</span>
            <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 whitespace-nowrap md:flex-nowrap"><span className="w-full text-sm font-bold md:w-auto">{formatBRL(d.currentPrice)}</span><span className="truncate text-[11px] text-muted-foreground line-through">{formatBRL(d.previousPrice)}</span><span className="shrink-0 rounded bg-savings px-1 text-[11px] font-bold leading-4 text-savings-foreground">−{d.dropPercent.toLocaleString('pt-BR')}%</span></span>
          </span>
        </Link></li>)}</ul>
      <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground md:truncate">Queda medida pelo nosso histórico de preços.<span className="hidden md:inline"> Confira o valor final no site da loja.</span></p>
    </div>
  </section>;
}
