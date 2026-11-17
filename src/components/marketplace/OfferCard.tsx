import { Link } from "@tanstack/react-router";
import { Truck } from "lucide-react";

import { ProductImage } from "@/components/marketplace/ProductImage";
import { CompareToggle, CompareWithLink } from "@/components/marketplace/CompareControls";
import { compareTypeOf } from "@/lib/compare-products";
import type { Offer } from "@/lib/search-offers.functions";

export const formatBRL = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const CARD_CLASS = "group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card p-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0";

export function OfferCard({ offer, rank,showStore=false,onImageUnavailable,features,compareWith }: { offer: Offer; rank?: number;showStore?:boolean;onImageUnavailable?:()=>void;features?:string[];compareWith?:{ id: string; title: string } }) {
  // Comparable products (phones, TVs, notebooks, listed appliances) get a compare control below the card link; other cards stay unchanged.
  if (compareTypeOf(offer.title)) {
    return (
      <div className={CARD_CLASS}>
        <Link to="/produto/$id" params={{ id: offer.id }} aria-label={`Ver detalhes de ${offer.title}`} className="flex flex-1 flex-col rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <OfferCardBody offer={offer} rank={rank} showStore={showStore} onImageUnavailable={onImageUnavailable} features={features} />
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
      <OfferCardBody offer={offer} rank={rank} showStore={showStore} onImageUnavailable={onImageUnavailable} features={features} />
    </Link>
  );
}

function OfferCardBody({ offer, rank,showStore=false,onImageUnavailable,features }: { offer: Offer; rank?: number | undefined;showStore?:boolean;onImageUnavailable?:(()=>void) | undefined;features?:string[] | undefined }) {
  return (
    <>
      <div className="relative h-40 w-full overflow-hidden rounded-md">
        <ProductImage
          src={offer.imageUrl}
          alt={offer.title}
          loading="lazy"
          {...(onImageUnavailable ? {onUnavailable:onImageUnavailable} : {})}
          className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
          placeholderClassName="rounded-none bg-card"
        />
        {offer.discountPercent || offer.freeShipping ? (
          <div className="absolute left-1.5 right-1.5 top-1.5 flex flex-wrap items-center gap-1">
            {offer.discountPercent ? (
              <span title="Desconto informado pela loja" aria-label={`-${offer.discountPercent}%, desconto informado pela loja`} className="whitespace-nowrap rounded-full bg-savings px-2 py-0.5 text-[10px] font-bold text-savings-foreground shadow-card">
                -{offer.discountPercent}%<span aria-hidden="true" className="sm:hidden"> (loja)</span><span aria-hidden="true" className="hidden sm:inline"> · Desconto informado pela loja</span>
              </span>
            ) : null}
            {offer.freeShipping ? (
              <span className="flex items-center gap-1 rounded-full bg-card px-2 py-0.5 text-[10px] font-semibold text-savings shadow-card">
                <Truck className="size-3" /> Frete grátis
              </span>
            ) : null}
          </div>
        ) : null}
        {rank ? (
          <span className="absolute bottom-1.5 left-1.5 flex size-7 items-center justify-center rounded-full bg-ink font-display text-xs font-extrabold text-ink-foreground shadow-card">
            {rank}
          </span>
        ) : null}
      </div>

      <h3 className="mt-3 line-clamp-2 min-h-10 text-sm font-medium leading-5 text-foreground transition-colors group-hover:text-primary">
        {offer.title}
      </h3>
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
      </div>
    </>
  );
}
