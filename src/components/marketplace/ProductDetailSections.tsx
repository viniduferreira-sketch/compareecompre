import { ExternalLink, Star } from "lucide-react";

import { formatBRL } from "@/components/marketplace/OfferCard";
import { StoreLogo } from "@/components/marketplace/StoreLogo";
import { PriceVerification } from "@/components/marketplace/PriceVerification";
import type { ComparedOffer } from "@/lib/product-comparison";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { recordOutboundClick } from "@/lib/outbound-clicks";
import { Link } from "@tanstack/react-router";
import { storeSlug } from "@/lib/store-pages";
import { DESCRIPTION_SUMMARY_BLOCKS, descriptionBlocks, type DescriptionBlock } from "@/lib/product-description";
import { useMemo, useState } from "react";

const SOURCE_LABEL: Record<string, string> = { mercadolivre: "Mercado Livre", awin: "loja parceira" };

export function RatingStars({ rating }: { rating: { value: number; count: number; source: string } }) {
  const label = `${rating.value.toFixed(1).replace(".", ",")} de 5 estrelas, ${rating.count} avaliações`;
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-graphite" aria-label={label}>
      <span className="flex" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => {
          const fill = Math.max(0, Math.min(1, rating.value - i));
          return (
            <span key={i} className="relative size-4">
              <Star className="absolute inset-0 size-4 text-brand/30" strokeWidth={1.75} />
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className="size-4 fill-brand text-brand" strokeWidth={1.75} />
              </span>
            </span>
          );
        })}
      </span>
      <span className="font-semibold">{rating.value.toFixed(1).replace(".", ",")}</span>
      <span className="text-muted-foreground">
        ({rating.count.toLocaleString("pt-BR")} avaliações · via {SOURCE_LABEL[rating.source] ?? rating.source})
      </span>
    </div>
  );
}

type PricedProduct = {
  id: string;
  title: string;
  category?: string | null;
  source: string;
  store: string;
  storeLogoUrl?: string | null;
  sellerName?: string | null;
  price: number | null;
  affiliateUrl: string;
  freeShipping: boolean;
  shippingCost?: number | null;
  last_synced_at?: string;
};
/** Price table by store: every exact-match partner offer, or this store's own offer when it is the only one. */
export function StorePrices({ product, offers }: { product: PricedProduct; offers: ComparedOffer[] }) {
  const own: ComparedOffer[] =
    product.price && product.price > 0
      ? [
          {
            id: product.id,
            store: product.store,
            storeLogoUrl: product.storeLogoUrl ?? null,
            price: product.price,
            affiliateUrl: product.affiliateUrl,
            source: product.source,
            freeShipping: product.freeShipping,
            shippingCost: product.shippingCost ?? null,
            sellerName: product.sellerName ?? null,
            ...(product.last_synced_at ? { last_synced_at: product.last_synced_at } : {}),
          },
        ]
      : [];
  const rows = offers.length >= 2 ? offers : own;
  if (!rows.length) return null;
  return (
    <section className="mt-6" aria-labelledby="comparar-ofertas">
      <h2 id="comparar-ofertas" className="font-display text-lg font-semibold text-graphite">
        Preços por loja
      </h2>
      {/* relative: the visually hidden header label is absolutely positioned and must stay inside this scroll area, or it widens the whole page on phones. */}
      <div className="relative mt-3 overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm text-graphite">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th scope="col" className="px-3 py-3">
                Loja / vendedor
              </th>
              <th scope="col" className="px-3 py-3">
                Preço
              </th>
              <th scope="col" className="px-3 py-3">
                Frete
              </th>
              <th scope="col" className="px-3 py-3">
                <span className="sr-only">Link da oferta</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((offer, index) => (
              <tr
                key={offer.id}
                className={cn("border-b border-border", index === 0 && rows.length > 1 && "bg-deal-soft/60")}
              >
                <td className="px-3 py-3">
                  <StoreLogo store={offer.store} logoUrl={offer.storeLogoUrl ?? undefined} className="mb-1 size-10" />
                  <Link
                    to="/loja/$slug"
                    params={{ slug: storeSlug(offer.store) }}
                    className="font-medium hover:underline"
                  >
                    {offer.store}
                  </Link>
                  {offer.sellerName && <p className="text-xs text-muted-foreground">{offer.sellerName}</p>}
                  <PriceVerification verifiedAt={offer.last_synced_at} className="ml-2" />
                </td>
                <td className="whitespace-nowrap px-3 py-3 font-semibold">{formatBRL(offer.price)}</td>
                <td className="px-3 py-3">
                  {offer.freeShipping || offer.shippingCost === 0
                    ? "Grátis"
                    : offer.shippingCost != null
                      ? formatBRL(offer.shippingCost)
                      : "Consultar na loja"}
                </td>
                <td className="px-3 py-3">
                  <Button size="sm" asChild>
                    <a
                      href={offer.affiliateUrl}
                      onClick={() =>
                        recordOutboundClick(
                          { ...offer, title: product.title, category: product.category },
                          "compare_store",
                        )
                      }
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                    >
                      Ir à loja <ExternalLink className="size-3.5" />
                    </a>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function SpecsTable({ rows }: { rows: Array<readonly [string, string]> }) {
  return (
    <table className="w-full min-w-[300px] text-sm text-graphite">
      <tbody>
        {rows.map(([label, value], index) => (
          <tr key={`${label}-${index}`} className={index % 2 === 0 ? "bg-zebra" : ""}>
            <th scope="row" className="w-2/5 rounded-l-md px-3 py-2 text-left font-medium">
              {label}
            </th>
            <td className="rounded-r-md px-3 py-2">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export { descriptionParagraphs } from "@/lib/product-description";

/** One block per paragraph; consecutive "TÍTULO – texto" topics render as a list with the title in bold. */
export function FormattedDescription({ blocks }: { blocks: DescriptionBlock[] }) {
  const groups: Array<DescriptionBlock | Extract<DescriptionBlock, { kind: "topic" }>[]> = [];
  for (const block of blocks) {
    const last = groups[groups.length - 1];
    if (block.kind === "topic" && Array.isArray(last)) last.push(block);
    else groups.push(block.kind === "topic" ? [block] : block);
  }
  return (
    <div className="max-w-3xl text-base leading-[1.6] text-graphite">
      {groups.map((group, index) =>
        Array.isArray(group) ? (
          <ul key={index} className="mb-4 list-disc space-y-2 pl-5 last:mb-0">
            {group.map((topic, i) => (
              <li key={i}>
                <strong className="font-semibold">{topic.title}</strong>
                {topic.text ? ` – ${topic.text}` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p key={index} className="mb-4 last:mb-0">
            {group.text}
          </p>
        ),
      )}
    </div>
  );
}

/** Store description summary: the first paragraphs stay visible, the rest opens with "Ver descrição completa" (kept in the HTML). */
export function StoreDescription({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const blocks = useMemo(() => descriptionBlocks(text), [text]);
  const summary = blocks.slice(0, DESCRIPTION_SUMMARY_BLOCKS);
  const rest = blocks.slice(DESCRIPTION_SUMMARY_BLOCKS);
  return (
    <div className="mt-3">
      <FormattedDescription blocks={summary} />
      {rest.length > 0 && (
        <>
          <div id="store-description-rest" hidden={!open} className="mt-4">
            <FormattedDescription blocks={rest} />
          </div>
          {!open && (
            <Button
              variant="link"
              className="mt-2 h-11 px-0 text-primary"
              aria-expanded={open}
              aria-controls="store-description-rest"
              onClick={() => setOpen(true)}
            >
              Ver descrição completa
            </Button>
          )}
        </>
      )}
    </div>
  );
}
