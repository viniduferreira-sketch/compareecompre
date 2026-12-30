import { Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { TrendingDown } from "lucide-react";
import storeIcon from "@/assets/trust/store.webp.asset.json";
import productsIcon from "@/assets/trust/products.webp.asset.json";
import syncIcon from "@/assets/trust/sync.webp.asset.json";
import secureIcon from "@/assets/trust/secure.webp.asset.json";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { ProductImage } from "@/components/marketplace/ProductImage";
import { PriceVerification } from "@/components/marketplace/PriceVerification";
import { CardBadgeRow, formatBRL } from "@/components/marketplace/OfferCard";
import { monitoredStoresQuery } from "@/lib/monitored-stores.queries";
import { getPriceDrops } from "@/lib/price-drops.functions";

/** Real catalog numbers only: active monitored stores and the distinct visible products they list. */
export function useCatalogStats() {
  const { data } = useQuery(monitoredStoresQuery());
  if (!data) return null;
  const active = data.filter((s) => s.count > 0);
  return { stores: active.length, products: active.reduce((sum, s) => sum + s.count, 0) };
}

const n = (v: number) => v.toLocaleString("pt-BR");

export function HomeTrustSignals() {
  const stats = useCatalogStats();
  const items = [
    {
      icon: storeIcon.url,
      label: stats ? `Comparamos preços em ${n(stats.stores)} lojas parceiras` : "Comparamos preços em lojas parceiras",
    },
    { icon: productsIcon.url, label: stats ? `${n(stats.products)} produtos monitorados` : "Produtos monitorados" },
    { icon: syncIcon.url, label: "Preços atualizados todos os dias" },
    { icon: secureIcon.url, label: "Conexão protegida (HTTPS)" },
  ];
  return (
    <section aria-label="Sobre o catálogo" className="mx-auto mt-4 max-w-7xl px-5 md:mt-5 lg:px-8">
      <ul className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 gap-y-5 rounded-[14px] border border-border bg-card p-5 text-sm font-semibold leading-5 text-foreground shadow-card sm:p-6 lg:grid-cols-4 lg:divide-x lg:divide-border lg:p-8">
        {items.map(({ icon, label }) => (
          <li
            key={label}
            className="flex min-w-0 items-center gap-2 text-[13px] sm:gap-3 sm:text-sm lg:px-4 lg:first:pl-0"
          >
            <img
              src={icon}
              alt=""
              width={56}
              height={56}
              loading="lazy"
              className="size-10 sm:size-12 shrink-0 object-contain md:size-14"
            />
            <span className="min-w-0">{label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FooterTrustSummary() {
  const stats = useCatalogStats();
  if (!stats) return null;
  return (
    <p className="mt-3 text-xs text-footer-foreground/80">
      {n(stats.stores)} lojas parceiras · {n(stats.products)} produtos monitorados · sincronização automática diária
    </p>
  );
}

const homeDropsQuery = () =>
  queryOptions({ queryKey: ["price-drops-7d"], queryFn: () => getPriceDrops(), staleTime: 300000 });

/** Same data and rules as /quedas-de-preco and the Telegram drafts (recent_price_drops). */
export function HomePriceDrops() {
  const { data } = useQuery(homeDropsQuery());
  const items = (data ?? []).filter((d) => d.imageUrl).slice(0, 16);
  if (items.length < 4) return null;
  return (
    <section className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-primary">
            <TrendingDown className="size-4" aria-hidden />
            Histórico real dos últimos 7 dias
          </p>
          <h2 className="mt-1 font-display text-2xl font-extrabold md:text-3xl">Ofertas em queda</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Produtos cujo preço caiu 5% ou mais segundo o nosso histórico, não o "preço de" da loja.
          </p>
        </div>
        <Link
          to="/quedas-de-preco"
          search={{ categoria: undefined, loja: undefined }}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
        >
          Ver todas as quedas
        </Link>
      </div>
      <Carousel
        opts={{ align: "start", dragFree: true, containScroll: "trimSnaps" }}
        aria-label="Ofertas em queda"
        className="mt-4"
      >
        <CarouselContent className="-ml-3">
          {items.map((item) => (
            <CarouselItem key={item.id} className="basis-[46%] pl-3 sm:basis-1/3 lg:basis-1/5">
              <Link
                to="/produto/$id"
                params={{ id: item.id }}
                className="flex h-full flex-col rounded-lg border border-border bg-card p-3 shadow-sm hover:border-primary/30"
              >
                <div className="relative h-36">
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-contain p-2"
                    placeholderClassName="bg-card"
                  />
                </div>
                <CardBadgeRow dropPercent={item.dropPercent} />
                <h3 className="mt-2 line-clamp-2 min-h-10 text-sm font-medium">{item.title}</h3>
                <div className="mt-auto pt-2">
                  <p className="text-xs text-muted-foreground">
                    Antes: <span className="line-through">{formatBRL(item.previousPrice)}</span>
                  </p>
                  <p className="font-display text-xl font-bold">{formatBRL(item.currentPrice)}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{item.store}</p>
                  <PriceVerification verifiedAt={item.last_synced_at} className="mt-2" />
                </div>
              </Link>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious aria-label="Anteriores" className="left-1 bg-card" />
        <CarouselNext aria-label="Próximas" className="right-1 bg-card" />
      </Carousel>
    </section>
  );
}
