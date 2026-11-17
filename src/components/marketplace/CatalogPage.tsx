import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate, useRouter } from '@tanstack/react-router';
import { Header } from './Header';
import { CategoryIntroduction, CategoryEditorial } from './CategoryEditorial';
import { OFFERS_COPY } from '@/lib/category-copy';
import { SiteFooter } from './SiteFooter';
import { SearchResults, type ActiveFilter } from './OfferResults';
import { OfferCard } from './OfferCard';
import { Button } from '@/components/ui/button';
import type { catalogResult } from '@/lib/catalog-pages.queries';
import { dealsPageQuery } from '@/lib/deals-page.queries';
import { catalogHref, type CatalogSearch } from '@/lib/catalog-pages';
import { PRODUCT_CATEGORIES, categorySlug } from '@/lib/category-pages';
import { relatedOffer } from '@/lib/related-products';
import { orderCatalog } from '@/lib/catalog-pages';
import type { OfferSort } from '@/lib/search-offers';
import { popularSearchProductsQuery, searchPageQuery } from '@/lib/search-page.queries';
import type { RelatedHit } from '@/lib/related-products';

export function CatalogError() { const router = useRouter(); return <main className="mx-auto max-w-3xl px-5 py-20"><h1 className="text-2xl font-bold">Não foi possível carregar os produtos</h1><Button className="mt-5" onClick={() => { void router.invalidate(); }}>Tentar novamente</Button></main>; }
export function CatalogPage({ search, deals, guidePublished=false }: { search: CatalogSearch; deals: boolean; guidePublished?: boolean }) {
  return deals ? <DealsCatalogPage search={search} guidePublished={guidePublished}/> : <PagedSearchPage search={search}/>;
}
function PagedSearchPage({ search }: { search: CatalogSearch }) {
  const { data } = useSuspenseQuery(searchPageQuery(search));
  const { data: popular } = useSuspenseQuery(popularSearchProductsQuery());
  return <CatalogView search={search} deals={false} data={data} popular={popular} relaxedQuery={data.relaxedQuery} fallbackCategory={data.fallbackCategory}/>;
}
function DealsCatalogPage({ search, guidePublished=false }: { search: CatalogSearch; guidePublished?: boolean }) {
  const { data: initial } = useSuspenseQuery(dealsPageQuery(search));
  const { data: popular } = useSuspenseQuery(popularSearchProductsQuery());
  const fallback = initial.paging.total === 0;
  const data = fallback ? { ...initial, offers: popular.map(relatedOffer), paging: { total: popular.length, limit: 24, offset: 0 } } : initial;
  return <CatalogView search={search} deals data={data} popular={popular} fallback={fallback} guidePublished={guidePublished}/>;
}
function CatalogView({ search, deals, data, popular, fallback=false, guidePublished=false, relaxedQuery=null, fallbackCategory=null }: { search: CatalogSearch; deals: boolean; data: ReturnType<typeof catalogResult>; popular: RelatedHit[]; fallback?: boolean; guidePublished?: boolean; relaxedQuery?: string | null; fallbackCategory?: { name: string; slug: string; products: RelatedHit[] } | null }) {
  const navigate = useNavigate();
  const path = deals ? '/ofertas' : '/busca';
  const update = (patch: Partial<CatalogSearch>) => { void navigate({ to: path, search: { ...search, ...patch } }); };
  const active: ActiveFilter[] = ['loja', 'marca', 'frete'].flatMap(key => { const value = search[key as keyof CatalogSearch]; return typeof value === 'string' ? [{id:key==='loja'?'store':key==='marca'?'brand':'freeShipping',value:data.availableFilters.find(f=>f.id===(key==='loja'?'store':'brand'))?.values.find(v=>categorySlug(v.id).replace(/-br$/,'')===categorySlug(value))?.id??value}] : []; });
  const sort = search.ordem === 'menor-preco' ? 'price_asc' : search.ordem === 'maior-desconto' || (deals && !search.ordem) ? 'discount' : 'relevance';
  return <div className="min-h-screen bg-background"><Header initialTerm={search.q ?? ''} onSearch={q=>{void navigate({to:'/busca',search:{q}});}}/><main>
    <nav aria-label="Você está em" className="mx-auto flex max-w-7xl gap-2 px-5 pt-7 text-sm text-muted-foreground lg:px-8"><Link to="/">Início</Link><span>›</span><span>{deals?'Ofertas':'Busca'}</span></nav>
    {deals && <nav aria-label="Categorias de ofertas" className="mx-auto flex max-w-7xl flex-wrap gap-2 px-5 pt-5 lg:px-8"><Button asChild size="sm" variant={!search.categoria?'default':'outline'}><Link to="/ofertas" search={{...search,categoria:undefined,pagina:1}}>Todas</Link></Button>{PRODUCT_CATEGORIES.map(category=><Button asChild key={category.slug} size="sm" variant={search.categoria===category.slug?'default':'outline'}><Link to="/ofertas" search={{...search,categoria:category.slug,pagina:1}}>{category.name}</Link></Button>)}</nav>}
    <SearchResults collapsibleFilters headingLabel={deals?'Ofertas':'Resultados da busca'} term={deals?'Ofertas do dia':search.q?`Resultados para “${search.q}”`:'Buscar produtos'} introduction={deals?<><CategoryIntroduction text={OFFERS_COPY.introduction} more={OFFERS_COPY.more}/>{fallback&&<p role="status" className="mt-3 text-sm">Não há ofertas com desconto nesta seleção. Veja produtos populares das lojas parceiras.</p>}</>:relaxedQuery?<p role="status" className="text-sm text-muted-foreground">Nenhum resultado para “{search.q}”. Mostrando resultados para “{relaxedQuery}”.</p>:undefined} offers={data.offers} filters={data.availableFilters} sort={sort as OfferSort} sortOptions={deals?[{value:'discount',label:'Maior desconto'},{value:'relevance',label:'Mais populares'},{value:'price_asc',label:'Menor preço'}]:[{value:'relevance',label:'Mais populares'},{value:'price_asc',label:'Menor preço'}]} page={fallback?1:search.pagina??1} total={data.paging.total} pageSize={24} showStore isLoading={false} activeFilters={active} onToggleFilter={filter=>{const key=filter.id==='store'?'loja':filter.id==='brand'?'marca':'frete';update({[key]:active.some(f=>f.id===filter.id&&f.value===filter.value)?undefined:categorySlug(filter.value),pagina:1});}} onSort={value=>update({ordem:value==='price_asc'?'menor-preco':String(value)==='discount'?'maior-desconto':'mais-populares',pagina:1})} onPage={pagina=>update({pagina})} pageHref={pagina=>catalogHref(path,{...(fallback?{ordem:'mais-populares'}:search),pagina})} emptyContent={<div><h2 className="text-lg font-bold">Nenhum resultado encontrado</h2><p className="mt-2 text-sm text-muted-foreground">Tente outro termo ou remova os filtros.</p><Button asChild className="mt-5"><Link to="/ofertas">Ver ofertas do dia</Link></Button><nav aria-label="Explorar categorias" className="my-6 flex flex-wrap gap-3">{PRODUCT_CATEGORIES.map(c=><Link key={c.slug} to="/categoria/$slug" params={{slug:c.slug}} className="text-sm font-semibold text-primary underline">{c.name}</Link>)}</nav><h2 className="mb-4 text-lg font-bold">{fallbackCategory?<>Produtos populares em <Link to="/categoria/$slug" params={{slug:fallbackCategory.slug}} className="text-primary underline">{fallbackCategory.name}</Link></>:'Produtos populares'}</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{orderCatalog(fallbackCategory?.products??popular).slice(0,8).map(hit=><OfferCard key={hit.objectID} offer={relatedOffer(hit)} showStore/>)}</div></div>}/>
    {deals&&(search.pagina??1)===1&&<CategoryEditorial name="ofertas" copy={OFFERS_COPY} guides={[]}/>}
  </main><SiteFooter/></div>;
}