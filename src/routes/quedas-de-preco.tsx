import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { Header } from '@/components/marketplace/Header';
import { SiteFooter } from '@/components/marketplace/SiteFooter';
import { ProductImage } from '@/components/marketplace/ProductImage';
import { CardBadgeRow, formatBRL } from '@/components/marketplace/OfferCard';
import { Button } from '@/components/ui/button';
import { PRODUCT_CATEGORIES } from '@/lib/category-pages';
import { CategoryEditorial, CategoryIntroduction } from '@/components/marketplace/CategoryEditorial';
import filterIcon from '@/assets/help/filter.webp.asset.json';
import calendarIcon from '@/assets/help/calendar.webp.asset.json';
import storeIcon from '@/assets/trust/store.webp.asset.json';
import guideIcon from '@/assets/help/guide.webp.asset.json';
import questionIcon from '@/assets/help/question.webp.asset.json';
import { DROPS_COPY } from '@/lib/category-copy';
import { getPriceDrops } from '@/lib/price-drops.functions';
import { publicStorePagesQuery } from '@/lib/public-stores.queries';
import { storeSlug, storeDisplayName } from '@/lib/store-pages';
import { itemListStructuredData } from '@/lib/structured-data';

const dropsQuery = () => queryOptions({ queryKey: ['price-drops-7d'], queryFn: () => getPriceDrops(), staleTime: 300000 });
const title = 'Quedas de preço nos últimos 7 dias | Compare e Compre';
const description = 'Produtos que baixaram 5% ou mais nos últimos 7 dias, medidos pelo histórico de preços do Compare e Compre. Veja preço anterior, atual e a queda.';

export const Route = createFileRoute('/quedas-de-preco')({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): { categoria?: string | undefined; loja?: string | undefined } => ({ categoria: typeof s['categoria'] === 'string' ? s['categoria'] : undefined, loja: typeof s['loja'] === 'string' ? s['loja'] : undefined }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(dropsQuery()), context.queryClient.ensureQueryData(publicStorePagesQuery())]),
  head: ({ match, loaderData }) => ({
    meta: [{ title }, { name: 'description', content: description }, { property: 'og:title', content: title }, { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' }, { property: 'og:url', content: 'https://compareecompre.com/quedas-de-preco' }, { name: 'twitter:card', content: 'summary_large_image' },
      ...(match.search.categoria || match.search.loja ? [{ name: 'robots', content: 'noindex, follow' }] : [])],
    links: [{ rel: 'canonical', href: 'https://compareecompre.com/quedas-de-preco' }],
    // The unfiltered list, in the order shown (the page renders at most 96 cards).
    scripts: match.search.categoria || match.search.loja ? [] : itemListStructuredData('Quedas de preço nos últimos 7 dias', (loaderData?.[0] ?? []).map(item => ({ name: item.title, path: `/produto/${encodeURIComponent(item.id)}` }))),
  }),
  component: PriceDropsPage,
  errorComponent: ({ error }) => <div role="alert" className="p-8">{error instanceof Error ? error.message : 'Erro ao carregar.'}</div>,
  notFoundComponent: () => <div className="p-8">Página não encontrada.</div>,
});

function PriceDropsPage() {
  const { data } = useSuspenseQuery(dropsQuery());
  const { data: identities } = useSuspenseQuery(publicStorePagesQuery());
  const { categoria, loja } = Route.useSearch();
  const navigate = useNavigate();
  // Store filter: by the store identity registered for the catalog merchant, the same one /loja/<slug> uses.
  const slugOf = (merchant: string) => { const identity = identities[merchant]; return identity ? storeSlug(identity.name) : null; };
  const scoped = loja ? data.filter(d => slugOf(d.merchant) === loja) : data;
  const storeIdentity = loja ? Object.values(identities).find(i => storeSlug(i.name) === loja) : undefined;
  const available = PRODUCT_CATEGORIES.filter(c => scoped.some(d => d.categorySlug === c.slug));
  const items = categoria ? scoped.filter(d => d.categorySlug === categoria) : scoped;
  return <>
    <Header initialTerm="" onSearch={q => { void navigate({ to: '/busca', search: { q } }); }} />
    <main className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
      <h1 className="font-display text-3xl font-bold">Quedas de preço{storeIdentity ? ` · ${storeDisplayName(storeIdentity.name)}` : ''}</h1>
      {loja && <p className="mt-2 flex flex-wrap gap-x-4 text-sm"><Link to="/loja/$slug" params={{ slug: loja }} className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">Ver produtos da loja</Link><Link to="/quedas-de-preco" search={{ categoria, loja: undefined }} className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">Ver quedas de todas as lojas</Link></p>}
      <CategoryIntroduction text="Comparamos o preço atual de cada produto com o preço que ele tinha há 7 dias, usando o nosso próprio histórico: registramos o preço de cada loja sempre que ele muda nas sincronizações." more="Só vale como preço anterior um valor que ficou registrado por pelo menos 24 horas antes de mudar. Quando o produto entrou no catálogo nesse período, usamos o primeiro preço registrado que cumpre essa regra. Produtos do Mercado Livre vendidos por mais de um vendedor ficam de fora. Aparecem aqui apenas quedas de 5% ou mais, em produtos disponíveis cujo preço atual ainda é o mesmo do nosso registro. Quedas acima de 70% não aparecem, porque quase sempre indicam erro de cadastro da loja. Não usamos o “preço de” informado pela loja. Confira o valor final no site da loja antes de comprar." />
      <nav aria-label="Filtrar por categoria" className="mt-6 flex flex-wrap gap-2">
        <Button asChild size="sm" variant={!categoria ? 'default' : 'outline'}><Link to="/quedas-de-preco" search={{ categoria: undefined, loja }}>Todas</Link></Button>
        {available.map(c => <Button asChild key={c.slug} size="sm" variant={categoria === c.slug ? 'default' : 'outline'}><Link to="/quedas-de-preco" search={{ categoria: c.slug, loja }}>{c.label}</Link></Button>)}
      </nav>
      {items.length === 0 ? <p className="mt-8 text-sm text-muted-foreground">Nenhuma queda de 5% ou mais nos últimos 7 dias nesta seleção.</p> :
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{items.slice(0, 96).map(item => <li key={item.id}>
          <Link to="/produto/$id" params={{ id: item.id }} className="flex h-full flex-col rounded-lg border border-border bg-card p-3 shadow-sm hover:border-primary/30">
            <div className="relative h-40"><ProductImage src={item.imageUrl} alt={item.title} loading="lazy" className="h-full w-full object-contain p-2" placeholderClassName="bg-card" /></div>
            <CardBadgeRow dropPercent={item.dropPercent} />
            <h2 className="mt-2 line-clamp-2 min-h-10 text-sm font-medium">{item.title}</h2>
            <div className="mt-auto pt-2 text-sm">
              <p className="text-xs text-muted-foreground">Antes: <span className="line-through">{formatBRL(item.previousPrice)}</span></p>
              <p className="font-display text-xl font-bold">{formatBRL(item.currentPrice)}</p>
              <p className="mt-1 truncate text-xs text-muted-foreground">{item.store} · mudou em {new Date(item.changedAt).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p>
            </div>
          </Link></li>)}</ul>}
      <div className="mt-12"><CategoryEditorial name="quedas de preço" copy={DROPS_COPY} guides={[]} bare checklistIcons={[filterIcon.url, calendarIcon.url, storeIcon.url, guideIcon.url]} faqIcon={questionIcon.url} /></div>
    </main>
    <SiteFooter />
  </>;
}
