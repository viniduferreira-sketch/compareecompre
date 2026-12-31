import { useQuery } from "@tanstack/react-query";
import { departmentLabel } from "@/lib/departments";
import { notFound, redirect, Link, createFileRoute } from "@tanstack/react-router";
import {
  BadgeCheck,
  ChevronRight,
  ExternalLink,
  Heart,
  Minus,
  Plus,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Truck,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Header } from "@/components/marketplace/Header";
import {storeSlug} from '@/lib/store-pages';
import { BlogPromotions } from "@/components/marketplace/BlogPromotions";
import { ProductBuying } from '@/components/marketplace/ProductBuying';
import { buyingGuideQuery } from '@/lib/product-buying.queries';
import { SiteFooter } from "@/components/marketplace/SiteFooter";
import { RelatedAlternatives, RelatedCategory } from "@/components/marketplace/RelatedProducts";
import { productBlogPromotionsQuery } from "@/lib/blog-promotions.queries";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { formatBRL } from "@/components/marketplace/OfferCard";
import { ProductImage } from "@/components/marketplace/ProductImage";
import { StoreLogo } from "@/components/marketplace/StoreLogo";
import { PriceAlertButton } from "@/components/marketplace/PriceAlertButton";
import { PriceVerification } from '@/components/marketplace/PriceVerification';
import { CompareToggle } from "@/components/marketplace/CompareControls";
import { Button } from "@/components/ui/button";
import { PageNotFound } from "@/components/marketplace/PageNotFound";
import { cn } from "@/lib/utils";
import { StorePrices, RatingStars, SpecsTable } from "@/components/marketplace/ProductDetailSections";
import { getProductDetail } from "@/lib/product-detail.functions";
import { PilotOffers } from "@/components/marketplace/PilotOffers";
import { recordOutboundClick } from "@/lib/outbound-clicks";
import { hasRealPriceHistory } from '@/lib/product-indexability';
import { withNetworkRetry } from '@/lib/network-retry';
import { publicStorePagesQuery } from '@/lib/public-stores.queries';
import { productGalleryImages } from '@/lib/product-gallery';
import { TelegramProductCard } from '@/components/marketplace/TelegramProductCard';
import { ProductReviews, ProductReviewsLink } from '@/components/marketplace/ProductReviews';
import { averageComparisonText, discountVerdict, priceAxisDomain, priceHistoryStats, priceVerdictText } from '@/lib/price-history-stats';
import { historyContext } from '@/lib/product-insights';
import { productPriceSummary } from '@/lib/product-summary';
import { getComparedOffers } from '@/lib/product-comparison.functions';
import { COMPARISON_CACHE_MS } from '@/lib/product-comparison';
import { departmentTaxonomyQuery } from '@/lib/listing-search.queries';
import { typeLinkHref } from '@/lib/listing-search';
import { categoryByName } from '@/lib/category-pages';
import { productCategoryLabel } from '@/lib/product-category-label';
import { classifyProduct, OTHER_TYPE } from '@/lib/product-taxonomy';

/** Department and subcategory from the site taxonomy (the same classifier the listings use). */
function productBlogTarget(product: { title: string; category: string | null; categoryName?: string | null; store?: string | null } | null): [string | null, string | null] {
  if (!product) return [null, null];
  const { department, type } = classifyProduct({ title: product.title, category: product.category, categoryName: product.categoryName ?? null, store: product.store ?? null });
  return [department, type === OTHER_TYPE ? null : type];
}
import { ProductValue } from '@/components/marketplace/ProductValue';

/** Same key and cache as the price table and the "menor preço" line, so the server render already holds the offers. */
const comparedOffersQuery = (key: string | null | undefined) => ({
  queryKey: ['compare-offers-exact', key ?? null],
  queryFn: () => key ? getComparedOffers({ data: { key } }) : Promise.resolve([]),
  staleTime: COMPARISON_CACHE_MS,
});

export const Route = createFileRoute("/produto/$id")({
  staticData: { sitemap: false },
  loader: async ({ context, params }) => {
    // An address that cannot be a product ID, or an ID we do not hold, answers 404 with the shared "not found" page.
    if (!/^[\w.-]{3,260}$/.test(params.id)) throw notFound();
    const product = await withNetworkRetry(() => getProductDetail({ data: { id: params.id } }));
    if (!product) throw notFound();
    // Old addresses (/produto/awin-…, /produto/MLB…) and bare codes answer 301 to /produto/<name>-<code>.
    // A different name with the right code is served as is: the canonical tag already points to the official address.
    const codeOf = (value: string) => value.slice(value.lastIndexOf("-") + 1);
    if (codeOf(params.id) !== codeOf(product.id) || (!params.id.includes("-") && product.id !== params.id)) throw redirect({ to: "/produto/$id", params: { id: product.id }, statusCode: 301 });
    // Blog posts and the buying guide are optional extras: if they fail, the product still renders and the sections stay hidden.
    const extras = await Promise.allSettled([
      context.queryClient.ensureQueryData(productBlogPromotionsQuery(...productBlogTarget(product))),
      context.queryClient.ensureQueryData(buyingGuideQuery(product?.title ?? '')),
      context.queryClient.ensureQueryData(publicStorePagesQuery()),
      context.queryClient.ensureQueryData(comparedOffersQuery(product?.comparisonKey)),
      context.queryClient.ensureQueryData(departmentTaxonomyQuery()),
    ]);
    const articles = extras[0];
    const guide = extras[1];
    const stores = extras[2];
    if (!product) return null;
    const [department, type] = productBlogTarget(product);
    const category = department ? categoryByName(department) : undefined;
    const taxonomy = extras[4]?.status === 'fulfilled' ? extras[4].value : [];
    const typeEntry = category && type ? taxonomy.find(d => d.slug === category.slug)?.types.find(t => t.type === type) : undefined;
    // Links to the product's own category and subcategory (the subcategory only when it holds products).
    const typeLink = category && typeEntry ? { label: typeEntry.type, href: typeLinkHref(category.slug, category.name, typeEntry) } : null;
    // A subcategory named like its category (Celulares) is linked once.
    const categoryLinks = category ? [...(typeLink ? [typeLink] : []), ...(typeLink?.label === category.label ? [] : [{ label: category.label, href: `/categoria/${category.slug}` }])] : [];
    // The spec sheet is built on the server (getProductDetail), where the store's description is read and dropped.
    const specs = product.specs;
    return { ...product, description: '', specs, categoryLinks, comparedOffers: extras[3]?.status === 'fulfilled' ? extras[3].value : [], presentationNow: Date.now(), articles: articles?.status === 'fulfilled' ? articles.value : [], guide: guide?.status === 'fulfilled' ? guide.value : null, storeIdentities: stores?.status === 'fulfilled' ? stores.value : {} };
  },
  notFoundComponent: () => <PageNotFound message="Este produto não existe." />,
  head: ({ loaderData, params }) => {
    const product = loaderData;
    const title = product
      ? `${product.title.slice(0, 38)} | Compare e Compre`
      : "Detalhes do produto | Compare e Compre";
    const description = product
      ? `Confira ${product.title.slice(0, 70)} na ${product.store.slice(0, 30)}. Veja preço, fotos e informações disponíveis; compre no site da loja.`
      : "Este produto não está disponível no momento. Explore outras ofertas das lojas parceiras no Compare e Compre.";
    const url = `https://compareecompre.com/produto/${encodeURIComponent(product?.id ?? params.id)}`;
    // Variants of one store product share a canonical: the group's main (cheapest) variant.
    const canonicalUrl = `https://compareecompre.com/produto/${encodeURIComponent(product?.canonicalId ?? params.id)}`;
    const image = product?.images.find((url) => url.startsWith("https://"));
    const validPrice = product?.price && Number.isFinite(product.price) && product.price > 0
      ? product.price
      : null;
    const productSchema = product
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.title,
          // The site's own product code, never the partner's ID.
          sku: product.id.slice(product.id.lastIndexOf("-") + 1),
          ...(product.images.length > 0 ? { image: product.images } : {}),
          ...(validPrice
            ? {
                offers: {
                  "@type": "Offer",
                  priceCurrency: "BRL",
                  price: validPrice.toFixed(2),
                  availability: product.status === "unavailable" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
                  url: canonicalUrl,
                  seller: {
                    "@type": "Organization",
                    name: product.store,
                  },
                },
              }
            : {}),
        }
      : null;
    const answeredQA = product?.qa.filter((item) => item.resposta) ?? [];
    const faqSchema = answeredQA.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: answeredQA.map((item) => ({
            "@type": "Question",
            name: item.pergunta,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.resposta,
            },
          })),
        }
      : null;

    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "robots", content: product?.seoIndexable ? "index, follow" : "noindex, follow" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { property: "og:url", content: canonicalUrl },
        { name: "twitter:card", content: "summary_large_image" },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
      scripts: [productSchema, faqSchema].flatMap((schema) =>
        schema
          ? [{
              type: "application/ld+json",
              children: JSON.stringify(schema).replace(/</g, "\\u003c"),
            }]
          : [],
      ),
    };
  },
  component: ProductPage,
});

const PERIODS = [
  { label: "40 dias", days: 40 },
  { label: "3 meses", days: 90 },
  { label: "6 meses", days: 180 },
  { label: "1 ano", days: 365 },
];

const formatAxisBRL = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(value);

const formatChartDate = (ts: number) => new Date(ts).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

function formatQADate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" }).format(date);
}

function ProductPage() {
  const data = Route.useLoaderData();
  const blogPosts = data?.articles ?? [];
  useQuery({ ...publicStorePagesQuery(), initialData: data?.storeIdentities ?? {} });
  const navigate = Route.useNavigate();
  const [activeImage, setActiveImage] = useState(0);
  const [favorite, setFavorite] = useState(false);
  const [helpful, setHelpful] = useState<boolean | null>(null);
  const [period, setPeriod] = useState(PERIODS[0]?.days ?? 40);

  const history = useMemo(
    () => (data?.priceHistory ?? []).filter(point => Date.parse(point.date) >= Date.now() - period * 86400000)
      .map(point => ({ ...point, ts: Date.parse(point.date) }))
      // Step chart: the latest registered price holds until now, so its step stays visible at the right edge.
      .flatMap((point, index, all) => index === all.length - 1 && Date.now() > point.ts ? [point, { ...point, ts: Date.now() }] : [point]),
    [data?.priceHistory, period],
  );
  const historyTicks = useMemo(() => {
    const seen = new Set<string>();
    return history.filter(point => {
      const day = formatChartDate(point.ts);
      if (seen.has(day)) return false;
      seen.add(day);
      return true;
    }).map(point => point.ts);
  }, [history]);
  // Photos that fail to load (or are placeholders) leave the gallery, the main one included: the next valid photo
  // takes its place. Only when none is left does the first stay, shown as the "no photo" placeholder.
  const [brokenImages, setBrokenImages] = useState<string[]>([]);
  const gallery = useMemo(() => {
    const all = productGalleryImages([...(data?.images ?? []), ...(data?.pageImages ?? [])]);
    const working = all.filter((image) => !brokenImages.includes(image));
    return working.length ? working : all.slice(0, 1);
  }, [data?.images, data?.pageImages, brokenImages]);
  const dropBroken = (image: string | undefined, _index: number) => {
    if (!image) return;
    setBrokenImages((current) => (current.includes(image) ? current : [...current, image]));
    setActiveImage(0);
  };
  const historyStats = useMemo(() => priceHistoryStats(data?.priceHistory ?? [], data?.price), [data?.priceHistory, data?.price]);
  const yDomain = useMemo(() => priceAxisDomain(history.map(point => point.price)), [history]);
  const yAxisWidth = Math.max(...yDomain.map(value => formatAxisBRL(value).length)) * 7 + 12;
  const priceVerdict = priceVerdictText(historyStats?.diffPercent ?? null);
  const discountSeal = useMemo(() => discountVerdict(data?.priceHistory ?? [], data?.price, data?.originalPrice), [data?.priceHistory, data?.price, data?.originalPrice]);
  const specs = data?.specs ?? [];
  const specRows = specs.map(item => [item.name, item.value] as const);
  const { data: comparedOffers = [] } = useQuery({ ...comparedOffersQuery(data?.comparisonKey), initialData: data?.comparedOffers ?? [], refetchOnWindowFocus: false });
  const priceSummary = data ? productPriceSummary({ price: data.price, store: data.store, offers: comparedOffers, priceHistory: data.priceHistory, lastSyncedAt: data.last_synced_at }) : null;
  // Only what the partner really sent: questions answered by buyers/sellers and its own pros and cons.
  const realQA = data?.qa ?? [];
  const hasProsCons = Boolean(data && (data.pros.length || data.cons.length));

  const attribute = (needle: string) =>
    data?.attributes.find((item) => item.name.toLowerCase().includes(needle))?.value ?? "—";

  return (
    <div className="min-h-screen bg-background">
      <Header
        initialTerm=""
        onSearch={(value) => navigate({ to: "/", search: { q: value } })}
      />

      <main className="mx-auto max-w-5xl px-5 py-8 text-sm sm:px-8 lg:px-12">
        {!data ? (
          <p className="rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
            Não encontramos os detalhes deste produto.{" "}
            <Link to="/" className="text-primary underline">
              Voltar para a home
            </Link>
          </p>
        ) : data.status === "unavailable" ? (
          <>
          <div className="rounded-2xl border border-border bg-card p-12 text-center">
            <h1 className="font-display text-lg font-bold text-graphite">Este produto não está mais disponível</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {data.stale ? `Não confirmamos a atualização de "${data.title}" há mais de sete dias.` : `A oferta de "${data.title}" foi encerrada ou está sem estoque na loja parceira.`}
            </p>
            <PriceVerification verifiedAt={data.last_synced_at} className="mt-3" />
            <Button asChild className="mt-5 bg-brand text-brand-foreground hover:bg-brand/90">
              <Link to="/" search={{ q: data.categoryName ?? data.title.split(" ").slice(0, 3).join(" ") }}>
                Buscar ofertas em {data.categoryName ? departmentLabel(data.categoryName) : "produtos similares"}
              </Link>
            </Button>
          </div>
          <RelatedCategory key={`unavailable-${data.id}`} id={data.id} />
          </>
        ) : (
          <>
            <header className="grid items-start gap-3 lg:grid-cols-2 lg:gap-5">
              <div className="min-w-0">
                <nav aria-label="Trilha de navegação" className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                  <Link to="/" className="hover:text-foreground">
                    Home
                  </Link>
                  <ChevronRight className="size-3" />
                  {data.categoryLinks.length ? [...data.categoryLinks].reverse().map((link, index) => (
                    <span key={link.href} className="contents">
                      {index > 0 && <ChevronRight className="size-3" />}
                      <a href={link.href} className="hover:text-foreground hover:underline">{link.label}</a>
                    </span>
                  )) : <span>{productCategoryLabel(data)}</span>}
                  <ChevronRight className="size-3" />
                  <span className="text-foreground/70">{data.title.split(" ").slice(0, 4).join(" ")}</span>
                </nav>

                <h1 className="mt-2 font-display text-lg font-bold leading-tight text-graphite sm:text-xl">
                  {data.title}
                </h1>
                <p><ProductReviewsLink productId={data.id} /></p>
                {data.rating ? <RatingStars rating={data.rating} /> : null}
                {data.officialStore ? (
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-seal-border bg-seal-soft px-3 py-1.5 text-xs font-semibold text-seal-foreground">
                    <BadgeCheck className="size-5 fill-seal text-seal-soft" strokeWidth={2} aria-hidden /> Loja oficial
                  </span>
                ) : data.sellerName ? (
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                    Vendido por {data.sellerName}{data.sellerLevel ? ` · reputação ${data.sellerLevel}` : ""}
                  </span>
                ) : null}
              </div>

            </header>

            <section className="mt-5 grid items-start gap-5 lg:grid-cols-2">
              {/* The photo area fills the card edge to edge, so the card starts on the same vertical line as the title. */}
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex aspect-square max-h-[420px] w-full items-center justify-center overflow-hidden bg-muted/40">
                  <ProductImage src={gallery[activeImage] ?? gallery[0]} alt={data.title} className="h-full w-full object-contain p-4" onUnavailable={() => dropBroken(gallery[activeImage], activeImage)} />
                </div>

                {gallery.length > 1 ? (
                  <div className="flex justify-center gap-2 overflow-x-auto p-3">
                    {gallery.map((image, index) => (
                      <button
                        key={image}
                        type="button"
                        onClick={() => setActiveImage(index)}
                        aria-label={`Ver imagem ${index + 1}`}
                        className={cn(
                          "size-11 shrink-0 overflow-hidden rounded-lg border bg-card p-1 transition-colors",
                          index === activeImage ? "border-primary" : "border-border hover:border-primary/50",
                        )}
                      >
                        <ProductImage src={image} alt="" className="h-full w-full object-contain" onUnavailable={() => dropBroken(image, index)} />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="flex min-w-0 flex-col gap-5">
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap gap-1.5">
                  {data.discountPercent && data.discountPercent > 0 ? (
                    <span className="inline-block rounded-md bg-brand px-2 py-0.5 text-[10px] font-semibold text-brand-foreground">
                      -{data.discountPercent}% · Desconto informado pela loja
                    </span>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    {data.originalPrice ? (
                      <p className="text-xs text-muted-foreground line-through">
                        {formatBRL(data.originalPrice)}
                      </p>
                    ) : null}
                    <p className="font-display text-2xl font-bold text-foreground">
                      {data.price ? formatBRL(data.price) : "Indisponível"}
                    </p>
                    <PriceVerification verifiedAt={data.last_synced_at} className="mt-2" />
                    {discountSeal ? (
                      <p className={cn("mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-md px-2 py-1 text-xs", discountSeal.kind === "real" ? "bg-savings/10 text-savings" : "bg-destructive/10 text-destructive")} title={discountSeal.detail}>
                        <span className="font-bold">{discountSeal.label}</span>
                        <span className="font-medium">{discountSeal.detail}</span>
                      </p>
                    ) : null}
                    {priceVerdict ? (
                      <p className={cn("mt-1 text-xs font-semibold", (historyStats?.diffPercent ?? 0) < 0 ? "text-savings" : "text-muted-foreground")}>
                        {priceVerdict}
                      </p>
                    ) : null}
                    {data.freeShipping ? (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-savings">
                        <Truck className="size-3.5" /> Frete grátis
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-col gap-2 text-xs text-muted-foreground sm:items-end sm:text-right">
                    <StoreLogo store={data.store} logoUrl={data.storeLogoUrl} className="size-14" />
                    <p>Melhor oferta em: <Link to="/loja/$slug" params={{slug:storeSlug(data.store)}} className="font-semibold text-foreground hover:underline">{data.store}</Link></p>
                  </div>
                </div>

                {data.variantSizes && data.variantSizes.length > 1 ? (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-foreground">Tamanhos disponíveis nesta loja</p>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {data.variantSizes.map((variant) => (
                        <li key={variant.id}>
                          <Link
                            to="/produto/$id"
                            params={{ id: variant.id }}
                            aria-current={variant.id === data.id ? "true" : undefined}
                            title={variant.price ? formatBRL(variant.price) : undefined}
                            className={cn(
                              "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border px-3 text-xs font-semibold transition-colors sm:min-h-9 sm:min-w-9",
                              variant.id === data.id ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:border-primary/50",
                            )}
                          >
                            {variant.size}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <ProductValue product={data} />
                <CompareToggle size="page" className="mt-4 w-full" product={{ id: data.id, title: data.title, imageUrl: gallery[0] ?? null, price: data.price, store: data.store,
                  extraCodes: data.attributes.filter(item => /c[oó]digo do fabricante|^modelo$|^mpn$|n[uú]mero de pe[cç]a/i.test(item.name)).map(item => item.value) }} />
                <Button className="mt-4 h-10 w-full rounded-md bg-brand text-sm text-brand-foreground hover:bg-brand/90" asChild>
                  <a href={data.affiliateUrl} onClick={() => recordOutboundClick(data, "best_offer")} target="_blank" rel="sponsored nofollow noopener noreferrer">
                    Ver melhor oferta <ExternalLink className="size-3.5" />
                  </a>
                </Button>

                <div className="mt-3 flex w-full items-center justify-end gap-2">
                  {data.price && data.status !== "unavailable" ? (
                    <PriceAlertButton productId={data.id} title={data.title} className="min-w-0 flex-1 rounded-md" />
                  ) : null}
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 shrink-0 rounded-md"
                    aria-pressed={favorite}
                    aria-label="Favoritar"
                    onClick={() => setFavorite((value) => !value)}
                  >
                    <Heart className={cn("size-3.5", favorite && "fill-destructive text-destructive")} />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 shrink-0 rounded-md"
                    aria-label="Compartilhar"
                    onClick={() => {
                      if (typeof navigator !== "undefined" && navigator.share) {
                        void navigator.share({ title: data.title, url: window.location.href });
                      } else if (typeof navigator !== "undefined") {
                        void navigator.clipboard?.writeText(window.location.href);
                      }
                    }}
                  >
                    <Share2 className="size-3.5" />
                  </Button>
                </div>
                {data.sellerCount > 0 && <p className="mt-2 text-center text-[11px] text-muted-foreground">{data.sellerCount} vendedor(es) anunciando este produto</p>}
                {hasRealPriceHistory(data.priceHistory) && <p className="mt-2 text-center text-[11px] text-muted-foreground">Histórico com preços registrados para esta oferta.</p>}
              </div>
              <TelegramProductCard productId={data.id} category={data.categoryName} />
              </div>
            </section>

            {(priceSummary || data.categoryLinks.length > 0) && <section className="mt-4 border-l-4 border-primary bg-secondary p-4" aria-labelledby="price-summary-heading">
              <h2 id="price-summary-heading" className="font-display text-base font-semibold text-foreground">Resumo de preços</h2>
              {priceSummary && <p className="mt-2 text-sm leading-relaxed text-foreground">{priceSummary}</p>}
              {data.categoryLinks.length > 0 && <p className="mt-2 text-sm text-foreground">Veja mais ofertas em{' '}
                {data.categoryLinks.map((link, index) => <span key={link.href}>{index > 0 ? ' e em ' : ''}<a href={link.href} className="font-semibold text-primary underline">{link.label}</a></span>)}.
              </p>}
            </section>}

            <ProductReviews key={data.id} productId={data.id} />

            <PilotOffers product={data} />
            <StorePrices product={data} offers={comparedOffers} />

            {hasRealPriceHistory(data.priceHistory) && (
              <section className="mt-8 rounded-xl border border-border bg-card p-5" aria-labelledby="price-history-heading">
                <h2 id="price-history-heading" className="font-display text-lg font-semibold text-graphite">Histórico de preços</h2>
                <p className="mt-2 text-sm font-medium text-foreground">{historyContext(data.priceHistory, period, data.price, data.presentationNow)}</p>
                {historyStats && (
                  <>
                    <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-muted/60 p-2">
                        <dt className="text-[11px] text-muted-foreground">Menor preço</dt>
                        <dd className="font-display text-sm font-semibold text-foreground">{formatBRL(historyStats.min)}</dd>
                      </div>
                      <div className="rounded-lg bg-muted/60 p-2">
                        <dt className="text-[11px] text-muted-foreground">Preço médio</dt>
                        <dd className="font-display text-sm font-semibold text-foreground">{formatBRL(historyStats.average)}</dd>
                      </div>
                      <div className="rounded-lg bg-muted/60 p-2">
                        <dt className="text-[11px] text-muted-foreground">Maior preço</dt>
                        <dd className="font-display text-sm font-semibold text-foreground">{formatBRL(historyStats.max)}</dd>
                      </div>
                    </dl>
                    {averageComparisonText(historyStats.diffPercent) && (
                      <p className="mt-2 text-sm font-medium text-foreground">{averageComparisonText(historyStats.diffPercent)}.</p>
                    )}
                  </>
                )}
                <div className="mt-3 h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={history} margin={{ left: 4, right: 8, top: 8, bottom: 0 }}>
                      <defs>
                        <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--savings)" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="var(--savings)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="ts"
                        type="number"
                        scale="time"
                        domain={["dataMin", "dataMax"]}
                        ticks={historyTicks}
                        tick={{ fontSize: 11 }}
                        stroke="var(--muted-foreground)"
                        minTickGap={24}
                        tickFormatter={formatChartDate}
                      />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        stroke="var(--muted-foreground)"
                        width={yAxisWidth}
                        domain={yDomain}
                        allowDataOverflow
                        tickFormatter={formatAxisBRL}
                      />
                      <ChartTooltip
                        formatter={(value: number) => [formatBRL(value), "Preço"]}
                        labelFormatter={(value: number) => formatChartDate(value)}
                        contentStyle={{
                          borderRadius: 12,
                          border: "1px solid var(--border)",
                          background: "var(--card)",
                          fontSize: 12,
                        }}
                      />
                      <Area
                        type="stepAfter"
                        dataKey="price"
                        baseValue={yDomain[0]}
                        stroke="var(--savings)"
                        strokeWidth={2}
                        fill="url(#priceFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {PERIODS.map((item) => (
                    <Button
                      key={item.days}
                      size="sm"
                      variant={period === item.days ? "ink" : "outline"}
                      className="rounded-full"
                      onClick={() => setPeriod(item.days)}
                    >
                      {item.label}
                    </Button>
                  ))}
                </div>

                <p className="mt-3 text-xs text-muted-foreground">
                  Preços registrados em datas anteriores para esta oferta.
                </p>
              </section>
            )}
            {specRows.length > 0 && (
              <section className="mt-8 rounded-xl border border-border bg-card p-5" aria-labelledby="specs-heading">
                <h2 id="specs-heading" className="mb-3 font-display text-lg font-semibold text-graphite">Ficha técnica</h2>
                <div className="overflow-x-auto">
                  <SpecsTable rows={specRows} />
                </div>
                {specs.some(row => row.derived) && <p className="mt-3 text-xs text-muted-foreground">Campos adicionais extraídos da descrição de {data.store}. Dados estruturados da loja têm prioridade; confirme a versão antes da compra.</p>}
              </section>
            )}
            <BlogPromotions posts={blogPosts} variant="product" />
            <ProductBuying id={data.id} title={data.title} initialGuide={data.guide} />
            <RelatedAlternatives key={`alternatives-${data.id}`} id={data.id} />
            {hasProsCons && (
              <section className="mt-8" aria-label="Prós e Contras">
                <div className="grid gap-5 rounded-xl border border-border bg-card p-5 md:grid-cols-2">
                  <div>
                    <h2 className="flex items-center gap-2 font-display text-sm font-semibold">
                      <Plus className="size-3.5 rounded-full bg-savings p-0.5 text-savings-foreground" /> Prós
                    </h2>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-muted-foreground">
                      {data.pros.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h2 className="flex items-center gap-2 font-display text-sm font-semibold">
                      <Minus className="size-3.5 rounded-full bg-primary p-0.5 text-primary-foreground" /> Contras
                    </h2>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-muted-foreground">
                      {data.cons.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            )}


            {realQA.length > 0 ? (
              <section className="mt-8">
                <h2 className="font-display text-base font-semibold text-foreground">Perguntas &amp; Respostas</h2>
                <Accordion type="single" collapsible className="mt-3 rounded-xl border border-border bg-card px-4">
                  {realQA.map((item, index) => (
                  <AccordionItem key={`${item.source}-${item.data}-${index}`} value={`qa-${index}`}>
                    <AccordionTrigger className="py-3 text-left text-sm font-medium hover:no-underline">
                      <span>
                        {item.pergunta}
                        <span className="mt-1 block text-[11px] font-normal text-muted-foreground">
                          {formatQADate(item.data)}
                        </span>
                      </span>
                    </AccordionTrigger>
                    {item.resposta ? (
                      <AccordionContent className="text-xs leading-relaxed text-muted-foreground">
                        {item.resposta}
                      </AccordionContent>
                    ) : null}
                  </AccordionItem>
                  ))}
                </Accordion>

                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
                <p className="text-xs font-medium text-foreground">Esse conteúdo foi útil?</p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant={helpful === true ? "ink" : "outline"}
                    className="h-8 rounded-full px-3 text-xs"
                    onClick={() => setHelpful(true)}
                  >
                    <ThumbsUp className="size-3.5" /> Sim
                  </Button>
                  <Button
                    size="sm"
                    variant={helpful === false ? "ink" : "outline"}
                    className="h-8 rounded-full px-3 text-xs"
                    onClick={() => setHelpful(false)}
                  >
                    <ThumbsDown className="size-3.5" /> Não
                  </Button>
                </div>
                {helpful !== null ? (
                  <span className="text-xs text-muted-foreground">Obrigado pelo seu retorno!</span>
                ) : null}
                </div>
              </section>
            ) : null}

              <div className="mt-8 flex flex-col items-start gap-3 rounded-xl border border-border bg-muted/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-foreground sm:text-sm">
                  Precisa de ajuda pra escolher? Nossos especialistas estão prontos para te atender!
                </p>
                <Button variant="ink" size="sm" className="h-9 shrink-0 rounded-full px-4 text-xs">
                  Falar com o especialista
                </Button>
              </div>
              <RelatedCategory key={`category-${data.id}`} id={data.id} />
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
