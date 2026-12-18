import { Link } from "@tanstack/react-router";
import { Truck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ProductImage } from "@/components/marketplace/ProductImage";
import { UnavailablePhoto } from "@/components/marketplace/UnavailablePhoto";
import { validProductImage } from "@/lib/rail-products";
import { PriceVerification } from '@/components/marketplace/PriceVerification';
import { CompareToggle, CompareWithLink } from "@/components/marketplace/CompareControls";
import { compareTypeOf } from "@/lib/compare-products";
import type { Offer } from "@/lib/search-offers.functions";
import { ReviewStars } from "@/components/marketplace/ReviewStars";
import { reviewAverageLabel, reviewCountLabel, type ReviewStat } from "@/lib/product-reviews";

export const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const CARD_CLASS = "group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card p-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0";

export function OfferCard({ offer, rank,showStore=false,onImageUnavailable,features,compareWith,review }: { offer: Offer; rank?: number;showStore?:boolean;onImageUnavailable?:()=>void;features?:string[];compareWith?:{ id: string; title: string };review?:ReviewStat | undefined }) {
  // Comparable products (phones, TVs, notebooks, listed appliances) get a compare control below the card link; other cards stay unchanged.
  if (compareTypeOf(offer.title)) {
    return (
      <div className={CARD_CLASS}>
        <Link to="/produto/$id" params={{ id: offer.id }} aria-label={`Ver detalhes de ${offer.title}`} className="flex flex-1 flex-col rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <OfferCardBody offer={offer} rank={rank} showStore={showStore} onImageUnavailable={onImageUnavailable} features={features} review={review} />
        </Link>
        <div className="mt-2">
          {compareWith ? <CompareWithLink current={compareWith} other={offer} />
            : <CompareToggle product={{ id: offer.id, title: offer.title, imageUrl: offer.imageUrl, price: offer.price, store: offer.store }} />}
        </div>
      </div>
    );
  }
  return (
    <Link
      to="/produto/$id"
      params={{ id: offer.id }}
      aria-label={`Ver detalhes de ${offer.title}`}
      className={CARD_CLASS}
    >
      <OfferCardBody offer={offer} rank={rank} showStore={showStore} onImageUnavailable={onImageUnavailable} features={features} review={review} />
    </Link>
  );
}

function OfferCardBody({ offer, rank,showStore=false,onImageUnavailable,features,review }: { offer: Offer; rank?: number | undefined;showStore?:boolean;onImageUnavailable?:(()=>void) | undefined;features?:string[] | undefined;review?:ReviewStat | undefined }) {
  return (
    <>
      <div className="relative h-40 w-full overflow-hidden rounded-md">
        {!validProductImage(offer.imageUrl) ? <UnavailablePhoto department={offer.department ?? offer.category} /> : <ProductImage
          src={offer.imageUrl}
          alt={offer.title}
          loading="lazy"
          {...(onImageUnavailable ? {onUnavailable:onImageUnavailable} : {})}
          className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
          placeholderClassName="rounded-none bg-card"
          fallback={<UnavailablePhoto department={offer.department ?? offer.category} />}
        />}
      </div>

      <CardBadgeRow rank={rank} discountPercent={offer.discountPercent} freeShipping={offer.freeShipping} />

      <h3 className="mt-2 line-clamp-2 min-h-10 text-sm font-medium leading-5 text-foreground transition-colors group-hover:text-primary">
        {offer.title}
      </h3>
      {/* Buyer reviews approved by us: shown only when the product has at least one. */}
      {review && review.total > 0 ? (
        <p data-testid="card-reviews" className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground" aria-label={`Nota ${reviewAverageLabel(review.average)} de 5, ${reviewCountLabel(review.total)}`}>
          <ReviewStars value={review.average} size="size-3.5" /><span aria-hidden="true">({review.total})</span>
        </p>
      ) : null}
      {features && features.length > 0 ? (
        <ul className="mt-1.5 flex flex-wrap gap-1" aria-label="Principais características">
          {features.map((feature) => <li key={feature} className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium leading-4 text-secondary-foreground">{feature}</li>)}
        </ul>
      ) : null}

      <div className="mt-auto pt-2">
        {offer.originalPrice ? (
          <p className="text-xs text-muted-foreground line-through">{formatBRL(offer.originalPrice)}</p>
        ) : (
          <p className="select-none text-xs text-transparent">—</p>
        )}
        <p className="font-display text-xl font-bold text-foreground">{formatBRL(offer.price)}</p>
        {showStore && <p className="mt-1 truncate text-xs text-muted-foreground">{offer.store.replace(/^kabum(?: br)?$/i,'KaBuM').replace(/ br$/i,'')}</p>}
        <PriceVerification verifiedAt={offer.last_synced_at} className="mt-2" />
      </div>
    </>
  );
}

/**
 * Seals live on their own fixed-height row between the photo and the title, so the photo stays clean
 * and titles/prices line up across a row even when a card has no seal. When the full "Frete grátis"
 * label does not fit next to the discount, only the truck icon is shown (its label stays for screen readers).
 */
export function CardBadgeRow({ rank, discountPercent, freeShipping, dropPercent }: { rank?: number | undefined; discountPercent?: number | null | undefined; freeShipping?: boolean | undefined; dropPercent?: number | undefined }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const fullWidth = useRef(0);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const row = rowRef.current;
    if (!row || !freeShipping) return;
    const measure = () => {
      if (!row.dataset['compact']) fullWidth.current = row.scrollWidth;
      setCompact(fullWidth.current > row.clientWidth + 0.5);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    void document.fonts?.ready.then(() => { if (!row.dataset['compact']) measure(); });
    return () => observer.disconnect();
  }, [freeShipping, discountPercent, rank]);
  return (
    <div ref={rowRef} data-compact={compact ? "true" : undefined} className="relative mt-2 flex h-5 min-w-0 flex-nowrap items-center gap-1 overflow-hidden">
      {rank ? (
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ink font-display text-[10px] font-extrabold text-ink-foreground">
          {rank}
        </span>
      ) : null}
      {dropPercent ? (
        <span className="shrink-0 whitespace-nowrap rounded-full bg-savings px-2 py-0.5 text-[11px] font-bold leading-4 text-savings-foreground">
          -{dropPercent.toLocaleString("pt-BR")}%
        </span>
      ) : null}
      {discountPercent ? (
        <span title="Desconto informado pela loja" aria-label={`-${discountPercent}%, desconto informado pela loja`} className="shrink-0 whitespace-nowrap rounded-full bg-savings px-1.5 py-0.5 text-[9px] font-bold leading-4 text-savings-foreground sm:text-[10px]">
          -{discountPercent}%<span aria-hidden="true"> (loja)</span>
        </span>
      ) : null}
      {freeShipping ? (
        <span title="Frete grátis" className="flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-deal-soft px-1.5 py-0.5 text-[9px] font-semibold leading-4 text-savings sm:text-[10px]">
          <Truck className="size-3 shrink-0" aria-hidden="true" />
          <span className={compact ? "sr-only" : undefined}>Frete grátis</span>
        </span>
      ) : null}
    </div>
  );
}
