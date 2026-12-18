import {ChevronLeft,ChevronRight,SlidersHorizontal} from 'lucide-react';
import {useEffect,useRef,useState,type MouseEvent,type ReactNode} from 'react';
import {Button} from '@/components/ui/button';
import {Skeleton} from '@/components/ui/skeleton';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {Sheet,SheetContent,SheetDescription,SheetTitle,SheetTrigger} from '@/components/ui/sheet';
import {OfferCard} from './OfferCard';
import {useQuery} from '@tanstack/react-query';
import {reviewStatsQuery} from '@/lib/product-reviews.queries';
import {categoryHref,categoryByName,categorySlug} from '@/lib/category-pages';
import {departmentLabel} from '@/lib/departments';
import type {Offer,OfferFilter,OfferSort} from '@/lib/search-offers';
export type ActiveFilter = { id: string; value: string };

type FilterSidebarProps = {
  filters: OfferFilter[];
  isLoading: boolean;
  active?: ActiveFilter[];
  onToggle?: (filter: ActiveFilter) => void;
  categoryFilterHref?:((value:string)=>string)|undefined;
  extra?:ReactNode;
};

function FilterSidebar({
  filters,
  isLoading,
  active = [],
  onToggle,
  categoryFilterHref,
  extra,
}: FilterSidebarProps) {
  if (isLoading) {
    return (
      <aside className="space-y-5" aria-label="Carregando filtros">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="space-y-3 border-b border-border pb-5">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-3/5" />
          </div>
        ))}
      </aside>
    );
  }

  return (
    <aside className="space-y-5" aria-label="Filtros de resultados">
      <div className="flex items-center gap-2 border-b border-border pb-4">
        <SlidersHorizontal className="size-4 text-primary" />
        <h2 className="font-display text-base font-bold">Filtros</h2>
      </div>
      {extra}
      {filters.slice(0, 8).map((filter) => (
        <section key={filter.id} className="border-b border-border pb-5">
          <h3 className="mb-2.5 text-sm font-bold">{filter.name}</h3>
          <ul className="space-y-2">
            {(filter.id === "store" || categoryFilterHref ? filter.values : filter.values.slice(0, 8)).map((value) => (
              <li key={value.id}>
                {filter.id === 'categoryName' ? <a href={categoryFilterHref?.(value.id)??categoryHref(categoryByName(value.id)?.slug??categorySlug(value.id))} aria-current={active.some(a=>a.id==='categoryName'&&a.value===value.id)?'page':undefined} className="flex items-center justify-between text-sm"><span>{departmentLabel(value.name)}</span><span className="text-xs text-muted-foreground">({value.results})</span></a> : <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={active.some((item) => item.id === filter.id && item.value === value.id)}
                    onChange={() => onToggle?.({ id: filter.id, value: value.id })}
                  />
                  <span className="min-w-0 flex-1 truncate">{value.name}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">({value.results})</span>
                </label>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </aside>
  );
}

function MobileFilterPanel({label='Filtros',...sidebar}:FilterSidebarProps&{label?:string}){
  const [open,setOpen]=useState(false);
  const count=(sidebar.active??[]).length;
  return <div className="mt-4 md:hidden">
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" className="w-full justify-center gap-2">
          <SlidersHorizontal className="size-4" />
          <span>{label}</span>
          {count>0?<span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold tabular-nums text-primary-foreground">{count}</span>:null}
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex w-[88%] max-w-sm flex-col gap-0 p-0 sm:max-w-sm">
        <SheetTitle className="sr-only">{label}</SheetTitle>
        <SheetDescription className="sr-only">Refine os produtos desta lista.</SheetDescription>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <FilterSidebar {...sidebar} />
        </div>
        <div className="border-t border-border p-4">
          <Button className="w-full" onClick={()=>setOpen(false)}>Ver produtos</Button>
        </div>
      </SheetContent>
    </Sheet>
  </div>;
}

function MobileListingPanel({ count, total, onClear, children }: { count: number; total: number; onClear?: (() => void) | undefined; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <div className="mt-4 md:hidden">
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" className="w-full justify-center gap-2"><SlidersHorizontal className="size-4" /><span>Filtrar ({count})</span></Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex w-[88%] max-w-sm flex-col gap-0 p-0 sm:max-w-sm">
        <SheetTitle className="border-b border-border px-5 py-4 font-display text-base font-bold">Filtrar</SheetTitle>
        <SheetDescription className="sr-only">Refine os produtos desta lista.</SheetDescription>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        <div className="grid grid-cols-[auto_1fr] gap-2 border-t border-border p-4">
          <Button variant="outline" onClick={onClear} disabled={!count}>Limpar</Button>
          <Button onClick={() => setOpen(false)}>Ver {total.toLocaleString('pt-BR')} {total === 1 ? 'produto' : 'produtos'}</Button>
        </div>
      </SheetContent>
    </Sheet>
  </div>;
}

/** Sliding window: current page centered with up to 3 pages on each side (7 total), no ellipses. */
export function paginationItems(page:number,totalPages:number,radius=3):number[]{
  const size=Math.min(totalPages,radius*2+1);
  const start=Math.max(1,Math.min(page-radius,totalPages-size+1));
  return Array.from({length:size},(_,i)=>start+i);
}

function Pagination({page,total,pageSize,onChange,pageHref}:{page:number;total:number;pageSize:number;onChange:(page:number)=>void;pageHref?:((page:number)=>string)|undefined;}) {
  const totalPages=Math.max(1,Math.ceil(total/pageSize));
  if(totalPages<=1)return null;
  const go=(p:number)=>(e:MouseEvent)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0)return;e.preventDefault();if(p!==page)onChange(p);};
  const item=(p:number,label:ReactNode,opts:{current?:boolean;aria?:string;disabled?:boolean}={})=>opts.disabled
    ?<Button key={String(opts.aria??p)} variant="outline" size="sm" className="h-10 min-w-10 px-3" disabled aria-label={opts.aria}>{label}</Button>
    :<Button key={String(opts.aria??p)} asChild variant={opts.current?'default':'outline'} size="sm" className="h-10 min-w-10 px-3"><a href={pageHref?pageHref(p):`?pagina=${p}`} onClick={go(p)} aria-label={opts.aria} aria-current={opts.current?'page':undefined} rel={opts.aria==='Página anterior'?'prev':opts.aria==='Próxima página'?'next':undefined}>{label}</a></Button>;
  return <nav className="mt-10 flex flex-wrap items-center justify-center gap-1.5" aria-label="Paginação">
    {item(page-1,<><ChevronLeft/><span className="hidden sm:inline">Anterior</span></>,{aria:'Página anterior',disabled:page===1})}
    {paginationItems(page,totalPages).map(p=>item(p,p,{current:p===page}))}
    {item(page+1,<><span className="hidden sm:inline">Próxima</span><ChevronRight/></>,{aria:'Próxima página',disabled:page===totalPages})}
  </nav>;
}

export function SearchResults({
  term,
  introduction,
  categoryMode=false,
  pageHref,
  offers,
  filters,
  sort,
  page,
  total,
  pageSize,
  isLoading,
  onSort,
  onPage,
  activeFilters,
  onToggleFilter,
  headingLabel,
  sortOptions,
  showStore=false,
  emptyContent,
  collapsibleFilters=false,
  filterPanel=false,
  filterPanelLabel='Filtros',
  categoryFilterHref,
  extraFilters,
  filtersLabel='Filtrar por loja e marca',
  headingLevel=1,
  listingFilters,
  mobileListingPanel,
  filterCount=0,
  onClearFilters,
  breadcrumb,
  beforeResults,
  afterResults,
  topBanner,
}: {
  listingFilters?:ReactNode;
  /** Mobile replacement for the listing panel (choices are staged and applied on "Ver X produtos"). */
  mobileListingPanel?:ReactNode;
  filterCount?:number;
  onClearFilters?:(()=>void)|undefined;
  breadcrumb?:Array<{label:string;href?:string|undefined}>;
  beforeResults?:ReactNode;
  /** Rendered last, below the product list and the pagination. */
  afterResults?:ReactNode;
  /** Rendered first, above the breadcrumb and title. */
  topBanner?:ReactNode;
  activeFilters: ActiveFilter[];
  onToggleFilter: (filter: ActiveFilter) => void;
  term: string;
  introduction?:ReactNode;
  categoryMode?:boolean;
  pageHref?:((page:number)=>string)|undefined;
  offers: Offer[];
  filters: OfferFilter[];
  sort: OfferSort;
  page: number;
  total: number;
  pageSize: number;
  isLoading: boolean;
  onSort: (sort: OfferSort) => void;
  onPage: (page: number) => void;
  headingLabel?:string;
  sortOptions?:Array<{value:string;label:string}>;
  showStore?:boolean;
  emptyContent?:ReactNode;
  collapsibleFilters?:boolean;
  filterPanel?:boolean;
  filterPanelLabel?:string;
  categoryFilterHref?:((value:string)=>string)|undefined;
  extraFilters?:ReactNode;
  filtersLabel?:string;
  headingLevel?:1|2;
}) {
  // Stars on cards: one small request per list, answered only for products with approved reviews.
  const {data:reviewStats}=useQuery(reviewStatsQuery(offers.map(offer=>offer.id)));
  const gridRef=useRef<HTMLDivElement>(null);
  const scrollPending=useRef(false);
  useEffect(()=>{
    if(!scrollPending.current)return;
    scrollPending.current=false;
    const toGrid=()=>{const el=gridRef.current;if(!el)return;const header=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height'))||0;window.scrollTo({top:Math.max(0,el.getBoundingClientRect().top+window.scrollY-header-16),behavior:'auto'});};
    toGrid();requestAnimationFrame(()=>requestAnimationFrame(toGrid));const t=setTimeout(toGrid,150);return()=>clearTimeout(t);
  },[page,offers]);
  return (
    <section className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
      {topBanner}
      {breadcrumb?<nav aria-label="Você está em" className="mb-5 flex flex-wrap gap-2 text-sm text-muted-foreground"><a href="/">Início</a>{breadcrumb.map((item,index)=><span key={index} className="contents"><span aria-hidden="true">›</span>{item.href?<a href={item.href}>{item.label}</a>:<span aria-current="page">{item.label}</span>}</span>)}</nav>:categoryMode&&<nav aria-label="Você está em" className="mb-5 flex gap-2 text-sm text-muted-foreground"><a href="/">Início</a><span>›</span><span>{term}</span></nav>}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">{headingLabel??(categoryMode?'Categoria':'Resultados da busca')}</p>
          {headingLevel===1?<h1 className="font-display text-2xl font-bold">{term}</h1>:<h2 className="font-display text-2xl font-bold">{term}</h2>}
          {introduction}
          <p className="mt-1 text-sm text-muted-foreground">{total.toLocaleString("pt-BR")} produtos encontrados</p>
          {offers.some(o=>o.discountPercent)&&<p className="mt-1 text-xs text-muted-foreground">“(loja)” no selo: desconto informado pela loja.</p>}
        </div>
        <div className="flex items-center gap-2 self-end">
          <span className="whitespace-nowrap text-sm text-muted-foreground">Ordenar por:</span>
          <Select value={sort} onValueChange={(value) => onSort(value as OfferSort)}>
            <SelectTrigger className="w-44 bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(sortOptions??[{value:'relevance',label:'Mais populares'},{value:'price_asc',label:'Menor preço'},{value:'price_desc',label:'Maior preço'}]).map(option=><SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {beforeResults}
      {listingFilters&&mobileListingPanel?<div className="mt-4 md:hidden">{mobileListingPanel}</div>:listingFilters?<MobileListingPanel count={filterCount} total={total} onClear={onClearFilters}>{listingFilters}</MobileListingPanel>:filterPanel?<MobileFilterPanel label={filterPanelLabel} filters={filters} isLoading={isLoading} active={activeFilters} onToggle={onToggleFilter} categoryFilterHref={categoryFilterHref} extra={extraFilters}/>:null}

      <div ref={gridRef} id="lista-produtos" className="scroll-mt-24 grid items-start gap-7 md:grid-cols-[210px_minmax(0,1fr)] lg:grid-cols-[230px_minmax(0,1fr)]">
        {listingFilters?<aside className="hidden md:block" aria-label="Filtros de resultados"><div className="mb-5 flex items-center justify-between gap-2 border-b border-border pb-4"><span className="flex items-center gap-2"><SlidersHorizontal className="size-4 text-primary" /><h2 className="font-display text-base font-bold">Filtros</h2></span>{filterCount>0&&onClearFilters?<button type="button" onClick={onClearFilters} className="text-sm font-semibold text-primary">Limpar</button>:null}</div>{listingFilters}</aside>:filterPanel?<div className="hidden md:block"><FilterSidebar filters={filters} isLoading={isLoading} active={activeFilters} onToggle={onToggleFilter} categoryFilterHref={categoryFilterHref} extra={extraFilters}/></div>:collapsibleFilters?<><details className="border-b border-border pb-4 md:hidden"><summary className="cursor-pointer text-sm font-bold">{filtersLabel}</summary><div className="mt-5"><FilterSidebar filters={filters} isLoading={isLoading} active={activeFilters} onToggle={onToggleFilter} categoryFilterHref={categoryFilterHref} extra={extraFilters}/></div></details><div className="hidden md:block"><FilterSidebar filters={filters} isLoading={isLoading} active={activeFilters} onToggle={onToggleFilter} categoryFilterHref={categoryFilterHref} extra={extraFilters}/></div></>:<FilterSidebar filters={filters} isLoading={isLoading} active={activeFilters} onToggle={onToggleFilter} categoryFilterHref={categoryFilterHref} extra={extraFilters}/>}
        <div className="min-w-0">
          {isLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 9 }).map((_, index) => <Skeleton key={index} className="h-80 rounded-lg" />)}
            </div>
          ) : offers.length === 0 ? (
            emptyContent ?? <div className="rounded-lg border border-dashed border-border bg-card px-6 py-16 text-center">
              <h2 className="font-display text-lg font-bold">Nenhum resultado encontrado</h2>
              <p className="mt-1 text-sm text-muted-foreground">{categoryMode?"Ainda não há ofertas nesta seleção. Confira outros produtos na busca.":"Tente buscar outro termo ou remover os filtros."}</p>{categoryMode&&<Button asChild variant="outline" className="mt-4"><a href="/?q=">Buscar produtos</a></Button>}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {offers.map((offer) => <OfferCard key={`${offer.store}-${offer.id}`} offer={offer} showStore={showStore} review={reviewStats?.[offer.id]} />)}
            </div>
          )}
          {!isLoading && offers.length > 0 ? (
            <Pagination page={page} total={total} pageSize={pageSize} onChange={p=>{scrollPending.current=true;onPage(p);}} pageHref={pageHref} />
          ) : null}
        </div>
      </div>
      {afterResults}
    </section>
  );
}

