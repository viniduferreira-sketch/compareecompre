import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, ExternalLink, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StoreLogo } from '@/components/marketplace/StoreLogo';
import { formatBRL } from '@/components/marketplace/OfferCard';
import { PriceVerification } from '@/components/marketplace/PriceVerification';
import { recordOutboundClick } from '@/lib/outbound-clicks';
import { getPilotOffers } from '@/lib/ml-pilot.functions';
import { mercadoLiderLabel, pilotSellerName, savingsVsMain } from '@/lib/ml-pilot';
import { cn } from '@/lib/utils';

type OurOffer = { id: string; title: string; source?: string | undefined; store: string; storeLogoUrl?: string | null | undefined; sellerName?: string | null | undefined;
  price: number | null | undefined; freeShipping?: boolean | undefined; affiliateUrl: string; last_synced_at?: string | null | undefined; category?: string | null | undefined; categoryName?: string | null | undefined };

type Row = { key: string; ours: boolean; store: string; logoUrl?: string | null | undefined; seller: string | null; clickSeller: string | null; sales: number | null; green: boolean; official: boolean; lider: string | null;
  price: number; freeShipping: boolean; verifiedAt: string | null | undefined; url: string; clickId: string; source: string };

/** "Compare as ofertas": our current offer plus up to three Mercado Livre offers from the EAN pilot, sorted by price. */
export function PilotOffers({ product }: { product: OurOffer }) {
  const { data: offers = [] } = useQuery({
    queryKey: ['ml-pilot-offers', product.id],
    queryFn: () => getPilotOffers({ data: { objectId: product.id } }),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  if (!offers.length) return null;
  // Our row only when this page has a current price; the Mercado Livre rows still help when it does not.
  const rows: Row[] = [
    ...(product.price ? [{ key: 'ours', ours: true, store: product.store, logoUrl: product.storeLogoUrl, seller: product.sellerName ?? null, clickSeller: product.sellerName ?? null, sales: null, green: false, official: false, lider: null,
      price: product.price, freeShipping: Boolean(product.freeShipping), verifiedAt: product.last_synced_at, url: product.affiliateUrl, clickId: product.id, source: product.source ?? 'awin' }] : []),
    ...offers.map(offer => ({ key: offer.itemId, ours: false, store: 'Mercado Livre', seller: pilotSellerName({ seller_nickname: offer.sellerNickname, official_store: offer.officialStore, mercado_lider: offer.mercadoLider }),
      clickSeller: offer.sellerNickname, sales: offer.sellerSales, green: offer.reputationLevel === '5_green', official: offer.officialStore,
      lider: mercadoLiderLabel(offer.mercadoLider), price: offer.price, freeShipping: offer.freeShipping, verifiedAt: offer.verifiedAt, url: offer.affiliateUrl, clickId: offer.itemId, source: 'mercadolivre' })),
  ].sort((a, b) => a.price - b.price || Number(b.ours) - Number(a.ours));
  const firstRow = rows[0];
  if (!firstRow) return null;
  const cheapest = firstRow.price;
  const savings = savingsVsMain(cheapest, rows.find(row => row.ours)?.price);
  return (
    <section className="mt-6 rounded-xl border border-border bg-card p-4" aria-labelledby="pilot-offers-heading">
      <h2 id="pilot-offers-heading" className="font-display text-lg font-semibold text-graphite">Compare as ofertas</h2>
      <p className="mt-1 text-xs text-muted-foreground">Mesmo produto (mesmo código EAN), em ordem de preço. Ofertas do Mercado Livre: só produto novo, de vendedor com reputação verde.</p>
      <ul className="mt-3 divide-y divide-border">
        {rows.map(row => (
          <li key={row.key} className={cn('grid gap-3 px-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:px-3', row.price === cheapest && 'rounded-lg bg-deal-soft/60')}>
            <div className="min-w-0">
              {row.price === cheapest && <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-deal-strong">Menor preço entre as ofertas listadas</p>}
              {row.price === cheapest && !row.ours && savings && <p className="mb-1 text-[11px] font-semibold text-savings">{formatBRL(savings.diff)} ({savings.pct}%) a menos que a oferta principal</p>}
              <div className="flex items-center gap-2">
                <StoreLogo store={row.store} logoUrl={row.logoUrl ?? undefined} className="h-7 w-20 shrink-0 rounded" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{row.seller && !row.ours ? row.seller : row.store}</p>
                  <p className="text-xs text-muted-foreground">{row.ours ? 'Oferta principal desta página' : 'Vendido no Mercado Livre'}</p>
                </div>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {row.green && <span className="inline-flex items-center gap-1 rounded-full bg-deal-soft px-2 py-0.5 text-[11px] font-semibold text-deal-strong"><span className="size-2 rounded-full bg-savings" aria-hidden />Reputação verde</span>}
                {row.official && <span className="inline-flex items-center gap-1 rounded-full border border-seal-border bg-seal-soft px-2 py-0.5 text-[11px] font-semibold text-seal-foreground"><BadgeCheck className="size-3.5" aria-hidden />Loja Oficial</span>}
                {row.lider && <span className="inline-flex rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">{row.lider}</span>}
                {row.sales != null && row.sales > 0 && <span className="inline-flex rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">{row.sales.toLocaleString('pt-BR')} vendas</span>}
                {row.freeShipping && <span className="inline-flex items-center gap-1 text-[11px] font-medium text-savings"><Truck className="size-3.5" aria-hidden />Frete grátis</span>}
              </div>
              <PriceVerification verifiedAt={row.verifiedAt} className="mt-1" />
            </div>
            <p className="font-display text-lg font-bold tabular-nums text-foreground sm:text-right">{formatBRL(row.price)}</p>
            <Button size="sm" className="h-10 sm:h-9" asChild>
              <a href={row.url} target="_blank" rel="sponsored nofollow noopener noreferrer"
                onClick={() => recordOutboundClick({ id: row.clickId, source: row.source, store: row.store, seller: row.clickSeller, title: product.title, price: row.price, category: product.categoryName ?? product.category }, 'compare_offers')}>
                Ver oferta <ExternalLink className="size-3.5" />
              </a>
            </Button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">Aviso: os botões levam ao site da loja. Recebemos comissão quando você compra por esses links, sem custo extra para você. Preço e frete podem mudar; confira na loja antes de comprar. Confira garantia, versão (nacional ou importada) e nota fiscal antes de comprar.</p>
    </section>
  );
}
