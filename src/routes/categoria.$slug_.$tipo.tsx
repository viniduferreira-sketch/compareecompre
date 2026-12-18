import {RETIRED_DEPARTMENT_SLUGS} from '@/lib/departments';
import {createFileRoute,notFound,redirect,useNavigate,useRouter,type ErrorComponentProps} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {Header} from '@/components/marketplace/Header';
import {SiteFooter} from '@/components/marketplace/SiteFooter';
import {SearchResults} from '@/components/marketplace/OfferResults';
import {ListingFilters,StagedListingPanel} from '@/components/marketplace/ListingFilters';
import {Button} from '@/components/ui/button';
import {departmentLabel} from '@/lib/departments';
import {categoryBySlug,categorySearch,categorySort,type CategorySearch} from '@/lib/category-pages';
import {departmentTaxonomyQuery,listingQuery,typeSummaryQuery} from '@/lib/listing-search.queries';
import {RETIRED_TYPE_SLUGS,activeFilterCount,applyListingChange,clearListingFilters,departmentTarget,formatTypeParam,hasListingFilters,listingQueryString,parseTypeParam,typeBySlug,typeHead,typeIntroduction,typePageExists,typePagePath,typeRepeatsDepartment} from '@/lib/listing-search';

import {loadPageEditorial} from '@/lib/page-editorial.functions';
import {applyEditorialRobots,editorialKey} from '@/lib/page-editorial';
import {PageEditorialText} from '@/components/marketplace/PageEditorialText';
import {BuyingGuides} from '@/components/marketplace/BlogPromotions';
import {listingGuidesQuery} from '@/lib/blog-promotions.queries';

const PAGE_SIZE=40;
const typeListing=(department:string,tipo:string,search:CategorySearch)=>listingQuery({scope:{department},search:{...search,tipo},pageSize:PAGE_SIZE,sort:categorySort(search.ordem)});
// Mobile panel drafts carry their chosen types in `tipo`, like the department page.
const draftListing=(department:string,search:CategorySearch)=>listingQuery({scope:{department},search,pageSize:PAGE_SIZE,sort:categorySort(search.ordem)});

export const Route=createFileRoute('/categoria/$slug_/$tipo')({
 staticData:{sitemap:true},validateSearch:categorySearch,
 loaderDeps:({search})=>search,
 beforeLoad:({params,search})=>{const merged=RETIRED_DEPARTMENT_SLUGS[params.slug],renamed=RETIRED_TYPE_SLUGS[params.tipo];if(merged||renamed)throw redirect({to:'/categoria/$slug/$tipo',params:{slug:merged??params.slug,tipo:renamed??params.tipo},search,statusCode:301});if(!categoryBySlug(params.slug)||!typeBySlug(params.tipo))throw notFound();},
 loader:async({params,deps,context})=>{
  const department=categoryBySlug(params.slug)?.name,type=typeBySlug(params.tipo);
  if(!department||!type)throw notFound();
  const taxonomy=await context.queryClient.ensureQueryData(departmentTaxonomyQuery());
  // Types below the page minimum (or extra chosen types) stay on the department page.
  const extra=parseTypeParam(deps.tipo,department);
  if(!typePageExists(taxonomy,department,type)||extra.length){
   const tipo=formatTypeParam([{department,type},...extra.filter(t=>t.type!==type)],department);
   const target=departmentTarget(params.slug,{...deps,tipo},taxonomy);
   throw redirect({...target,statusCode:typePageExists(taxonomy,department,type)?301:302});
  }
  const [,summary,pageText,guides]=await Promise.all([context.queryClient.ensureQueryData(typeListing(department,params.tipo,deps)),context.queryClient.ensureQueryData(typeSummaryQuery(department,type)),loadPageEditorial(context.queryClient,'subcategoria',editorialKey.subcategoria(params.slug,params.tipo)),context.queryClient.ensureQueryData(listingGuidesQuery(department,type)).catch(()=>[])]);
  return {introduction:typeIntroduction({type,department,...summary}),pageText,guides};
 },
 head:({params,match,loaderData})=>{const department=categoryBySlug(params.slug)?.name,type=typeBySlug(params.tipo);if(!department||!type)return {meta:[{title:'Página não encontrada | Compare e Compre'},{name:'description',content:'Este tipo de produto não está disponível no Compare e Compre.'},{property:'og:title',content:'Página não encontrada | Compare e Compre'},{property:'og:description',content:'Este tipo de produto não está disponível.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'},{name:'robots',content:'noindex'}]};return applyEditorialRobots(typeHead({department,type,page:match.search.pagina??1,filtered:hasListingFilters(match.search),description:loaderData?.introduction}),loaderData?.pageText.indexable===true);},
 errorComponent:TypePageError,
 notFoundComponent:()=> <main className="mx-auto max-w-3xl px-5 py-20"><h1 className="text-2xl font-bold">Página não encontrada</h1><p className="mt-3 text-muted-foreground">Este tipo de produto não existe.</p><Button asChild className="mt-5"><a href="/">Voltar ao início</a></Button></main>,
 component:TypePage,
});
function TypePageError({reset}:ErrorComponentProps){const router=useRouter();return <main className="mx-auto max-w-3xl px-5 py-20"><h1 className="text-2xl font-bold">Não foi possível carregar os produtos</h1><Button onClick={()=>{void router.invalidate();reset();}} className="mt-5">Tentar novamente</Button></main>;}
function TypePage(){
 const {slug,tipo}=Route.useParams(),search=Route.useSearch(),navigate=useNavigate();
 const {introduction,pageText,guides}=Route.useLoaderData();
 const department=categoryBySlug(slug)!.name,type=typeBySlug(tipo)!;
 const {data:taxonomy}=useSuspenseQuery(departmentTaxonomyQuery());
 const {data}=useSuspenseQuery(typeListing(department,tipo,search));
 const withType={...search,tipo};
 const go=(next:CategorySearch)=>{void navigate(departmentTarget(slug,next,taxonomy));};
 const page=search.pagina??1;
 return <div className="min-h-screen bg-background"><Header initialTerm="" onSearch={q=>{void navigate({to:'/busca',search:{q}});}}/><main><SearchResults categoryMode headingLabel={typeRepeatsDepartment(type,department)?'Categoria':departmentLabel(department)} breadcrumb={[{label:departmentLabel(department),href:`/categoria/${slug}`},{label:type}]} introduction={page===1?<p className="mt-3 max-w-4xl text-sm leading-6 text-muted-foreground">{introduction}</p>:undefined} afterResults={page===1?<><PageEditorialText html={pageText.html}/><BuyingGuides posts={guides}/></>:undefined} term={type} offers={data.offers} filters={[]} sort={categorySort(search.ordem)} page={page} total={data.total} pageSize={PAGE_SIZE} isLoading={false} activeFilters={[]} onToggleFilter={()=>{}}
  listingFilters={<ListingFilters facets={data.facets} selection={data.selection} onChange={change=>go(applyListingChange(withType,change,department))}/>} filterCount={activeFilterCount(search)} onClearFilters={()=>go({...clearListingFilters(search),tipo})}
  mobileListingPanel={<StagedListingPanel search={withType} initial={data} appliedCount={activeFilterCount(search)} department={department} queryFor={draft=>draftListing(department,draft)} clear={draft=>({...clearListingFilters(draft),tipo})} onApply={go}/>}
  onSort={sort=>go({...withType,ordem:sort==='price_asc'?'menor-preco':sort==='price_desc'?'maior-preco':undefined,pagina:1})} onPage={pagina=>go({...withType,pagina})} pageHref={pagina=>typePagePath(department,type)+listingQueryString({...search,pagina})}/></main><SiteFooter/></div>;
}
