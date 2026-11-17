import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { ExternalLink, X } from 'lucide-react';

import { Header } from '@/components/marketplace/Header';
import { SiteFooter } from '@/components/marketplace/SiteFooter';
import { ProductImage } from '@/components/marketplace/ProductImage';
import { StoreLogo } from '@/components/marketplace/StoreLogo';
import { formatBRL } from '@/components/marketplace/OfferCard';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getProductDetail } from '@/lib/product-detail.functions';
import { withNetworkRetry } from '@/lib/network-retry';
import { productGalleryImages } from '@/lib/product-gallery';
import { priceHistoryStats, priceVerdictText } from '@/lib/price-history-stats';
import { recordOutboundClick } from '@/lib/outbound-clicks';
import { COMPARE_BLOCK_MESSAGES, COMPARE_TYPES, comparableSelection, compareRows, compareTypeOf, lowestPriceIds, manufacturerCodes, parseCompareIds } from '@/lib/compare-products';

type CompareProduct = {
  id: string; title: string; imageUrl: string | null; store: string; storeLogoUrl: string | null; price: number | null;
  affiliateUrl: string; source: string; category: string | null; available: boolean; verdict: string | null; description: string; extraCodes: string[];
};

const compareProductsQuery = (ids: string[]) => queryOptions({
  queryKey: ['compare-products', ids], staleTime: 300000,
  queryFn: async (): Promise<CompareProduct[]> => {
    const details = await Promise.all(ids.map(id => withNetworkRetry(() => getProductDetail({ data: { id } })).catch(() => null)));
    return details.flatMap((d): CompareProduct[] => d ? [{
      id: d.id, title: d.title, imageUrl: productGalleryImages(d.images)[0] ?? null, store: d.store, storeLogoUrl: d.storeLogoUrl ?? null,
      price: d.status === 'unavailable' ? null : d.price, affiliateUrl: d.affiliateUrl, source: d.source, category: d.categoryName ?? d.category ?? null,
      available: d.status !== 'unavailable' && Boolean(d.price && d.affiliateUrl),
      verdict: priceVerdictText(priceHistoryStats(d.priceHistory, d.price)?.diffPercent ?? null),
      description: d.description ?? '',
      extraCodes: d.attributes.filter(a => /c[oó]digo do fabricante|^modelo$|^mpn$|n[uú]mero de pe[cç]a/i.test(a.name)).map(a => a.value),
    }] : []);
  },
});

const title = 'Comparar produtos lado a lado | Compare e Compre';
const description = 'Compare até três celulares, TVs, notebooks ou eletrodomésticos lado a lado: preço, loja, histórico e características informadas pelas lojas.';

export const Route = createFileRoute('/comparar')({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { ids?: string | undefined } => ({ ids: typeof search['ids'] === 'string' ? search['ids'] : undefined }),
  loaderDeps: ({ search }) => ({ ids: parseCompareIds(search.ids) }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(compareProductsQuery(deps.ids)),
  head: () => ({
    meta: [{ title }, { name: 'description', content: description }, { name: 'robots', content: 'noindex, follow' },
      { property: 'og:title', content: title }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' },
      { property: 'og:url', content: 'https://compareecompre.com/comparar' }, { name: 'twitter:card', content: 'summary' }],
  }),
  component: ComparePage,
  errorComponent: ({ error }) => <div role="alert" className="p-8">{error instanceof Error ? error.message : 'Não foi possível carregar a comparação.'}</div>,
  notFoundComponent: () => <div className="p-8">Comparação não encontrada.</div>,
});

const STICKY = 'sticky left-0 z-10 w-28 min-w-28 border-r border-border bg-card px-3 py-3 text-left align-top text-xs font-semibold text-muted-foreground sm:w-40 sm:min-w-40';

function ComparePage() {
  const { ids } = Route.useLoaderDeps();
  const { data } = useSuspenseQuery(compareProductsQuery(ids));
  const navigate = useNavigate();
  const identities = data.map(p => ({ ...p, type: compareTypeOf(p.title), codes: manufacturerCodes(p.title, p.extraCodes) }));
  const { kept, skipped } = comparableSelection(identities);
  const type = kept[0]?.type ?? null;
  const rows = type ? compareRows(type, kept) : [];
  const lowest = lowestPriceIds(kept.filter(p => p.available));
  const without = (id: string) => kept.filter(p => p.id !== id).map(p => p.id).join(',');
  const columns = kept.length;

  return <>
    <Header initialTerm="" onSearch={q => { void navigate({ to: '/busca', search: { q } }); }} />
    <main className="mx-auto max-w-6xl px-5 py-8 lg:px-8">
      <h1 className="font-display text-3xl font-bold">Comparar produtos{type ? `: ${COMPARE_TYPES[type].label}` : ''}</h1>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">As características abaixo foram lidas do título e da descrição enviados por cada loja; quando uma informação não aparece nesses textos, mostramos “—”. Confira os detalhes no site da loja antes de comprar.</p>
      {skipped.length > 0 && <ul role="status" className="mt-4 space-y-1 rounded-lg border border-border bg-muted/40 p-3 text-sm">
        {skipped.map(({ item, reason }) => <li key={item.id}><span className="font-medium">{item.title}</span> ficou fora: {COMPARE_BLOCK_MESSAGES[reason]}</li>)}
      </ul>}
      {ids.length > data.length && <p role="status" className="mt-4 text-sm text-muted-foreground">Algum produto do link não está mais disponível no catálogo e ficou fora da comparação.</p>}

      {columns < 2 ? (
        <div className="mt-8 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          <p>Escolha pelo menos dois produtos do mesmo tipo (celulares, TVs, notebooks, ar-condicionado, geladeiras, máquinas de lavar roupa, micro-ondas ou air fryers) com o botão “Comparar”.</p>
          {kept[0] && <Button asChild variant="outline" className="mt-4"><Link to="/produto/$id" params={{ id: kept[0].id }}>Voltar para {kept[0].title}</Link></Button>}
        </div>
      ) : (
        <>
          <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><span className="inline-block size-3 rounded-sm bg-accent" aria-hidden /> Linhas destacadas: os produtos têm valores diferentes.</p>
          <div className="mt-2 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full border-collapse text-sm" style={{ minWidth: `${7 + columns * 13}rem` }}>
              <caption className="sr-only">Comparação lado a lado de {columns} produtos</caption>
              <thead>
                <tr className="border-b border-border">
                  <th scope="row" className={STICKY}>Produto</th>
                  {kept.map(p => <td key={p.id} className="w-52 px-3 py-3 align-top">
                    <div className="relative">
                      <Link to="/comparar" search={{ ids: without(p.id) }} aria-label={`Remover ${p.title} da comparação`} className="absolute right-0 top-0 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></Link>
                      <div className="mx-auto h-32 w-32"><ProductImage src={p.imageUrl} alt={p.title} className="h-full w-full object-contain" placeholderClassName="bg-card" /></div>
                      <Link to="/produto/$id" params={{ id: p.id }} className="mt-2 line-clamp-3 font-medium leading-5 text-foreground hover:text-primary">{p.title}</Link>
                    </div>
                  </td>)}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border">
                  <th scope="row" className={STICKY}>Loja</th>
                  {kept.map(p => <td key={p.id} className="px-3 py-3 align-top"><span className="flex items-center gap-2"><StoreLogo store={p.store} logoUrl={p.storeLogoUrl} className="size-6" /><span className="text-xs">{p.store}</span></span></td>)}
                </tr>
                <tr className="border-b border-border">
                  <th scope="row" className={STICKY}>Preço</th>
                  {kept.map(p => <td key={p.id} className={cn('px-3 py-3 align-top', lowest.includes(p.id) && 'bg-savings/10')}>
                    {p.available && p.price ? <>
                      <p className="font-display text-lg font-bold text-foreground">{formatBRL(p.price)}</p>
                      {lowest.includes(p.id) && <span className="mt-1 inline-block rounded-full bg-savings px-2 py-0.5 text-[11px] font-bold text-savings-foreground">Menor preço</span>}
                    </> : <span className="text-muted-foreground">Indisponível</span>}
                  </td>)}
                </tr>
                <tr className="border-b border-border">
                  <th scope="row" className={STICKY}>Veredito de preço</th>
                  {kept.map(p => <td key={p.id} className="px-3 py-3 align-top text-xs">{p.available && p.verdict ? p.verdict : '—'}</td>)}
                </tr>
                <tr className="border-b border-border">
                  <th scope="row" className={STICKY}><span className="sr-only">Oferta</span></th>
                  {kept.map(p => <td key={p.id} className="px-3 py-3 align-top">
                    {p.available ? <Button asChild size="sm" className="w-full"><a href={p.affiliateUrl} target="_blank" rel="noopener noreferrer sponsored"
                      onClick={() => recordOutboundClick({ id: p.id, source: p.source, store: p.store, category: p.category, title: p.title, price: p.price }, 'compare_dialog_best')}>
                      Ver melhor oferta <ExternalLink className="size-3.5" /></a></Button> : null}
                  </td>)}
                </tr>
                <tr className="border-b border-border bg-muted/40">
                  <th scope="row" className={cn(STICKY, 'bg-muted text-foreground')}>Características</th>
                  <td colSpan={columns} className="px-3 py-2 text-xs text-muted-foreground">Lidas do título e da descrição da loja</td>
                </tr>
                {rows.map(row => <tr key={row.label} className={cn('border-b border-border last:border-b-0', row.differs && 'bg-accent/60')}>
                  <th scope="row" className={cn(STICKY, row.differs && 'bg-accent')}>{row.label}{row.differs && <span className="sr-only"> (valores diferentes)</span>}</th>
                  {row.values.map((value, index) => <td key={kept[index]!.id} className="px-3 py-3 align-top">{value ?? <span className="text-muted-foreground">—</span>}</td>)}
                </tr>)}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
    <SiteFooter />
  </>;
}
