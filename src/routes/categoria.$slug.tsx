import {RETIRED_DEPARTMENT_SLUGS} from '@/lib/departments';
import {createFileRoute,notFound,redirect,useNavigate,useRouter,type ErrorComponentProps} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {Header} from '@/components/marketplace/Header';
import {SiteFooter} from '@/components/marketplace/SiteFooter';
import {SearchResults} from '@/components/marketplace/OfferResults';
import {ListingFilters,StagedListingPanel} from '@/components/marketplace/ListingFilters';
import {categoryBySlug,categoryHead,categorySearch,categorySort,categoryHref,type CategorySearch} from '@/lib/category-pages';
import {Button} from '@/components/ui/button';
import {categoryContentQuery} from '@/lib/category-content.functions';
import {showCategoryContent} from '@/lib/category-content';
import {CATEGORY_COPY,copyFaqHead} from '@/lib/category-copy';
import {CategoryIntroduction,CategoryEditorial} from '@/components/marketplace/CategoryEditorial';
import {CategoryBanners,SubcategoryRow} from '@/components/marketplace/CategoryTopBlocks';
import {departmentTaxonomyQuery,listingQuery} from '@/lib/listing-search.queries';
import {loadPageEditorial} from '@/lib/page-editorial.functions';
import {applyEditorialRobots} from '@/lib/page-editorial';
import {PageEditorialText} from '@/components/marketplace/PageEditorialText';
import {BuyingGuides} from '@/components/marketplace/BlogPromotions';
import {listingGuidesQuery} from '@/lib/blog-promotions.queries';
import {activeFilterCount,applyListingChange,clearListingFilters,departmentTarget,hasListingFilters} from '@/lib/listing-search';

const PAGE_SIZE=40;
const departmentListing=(department:string,search:CategorySearch)=>listingQuery({scope:{department},search,pageSize:PAGE_SIZE,sort:categorySort(search.ordem)});

export const Route=createFileRoute('/categoria/$slug')({
 staticData:{sitemap:true},validateSearch:categorySearch,
 loaderDeps:({search})=>search,
 beforeLoad:({params,search})=>{const merged=RETIRED_DEPARTMENT_SLUGS[params.slug];if(merged)throw redirect({to:'/categoria/$slug',params:{slug:merged},search,statusCode:301});if(!categoryBySlug(params.slug))throw notFound();},
 loader:async({params,deps,context})=>{
  const category=categoryBySlug(params.slug);if(!category)throw notFound();
  const taxonomy=await context.queryClient.ensureQueryData(departmentTaxonomyQuery());
  // A single chosen type that has its own page lives at that page's address.
  const target=departmentTarget(params.slug,deps,taxonomy);
  if(target.to!=='/categoria/$slug')throw redirect({...target,statusCode:301});
  const [,editorial,pageText,guides]=await Promise.all([context.queryClient.ensureQueryData(departmentListing(category.name,deps)),showCategoryContent(deps.pagina)?context.queryClient.ensureQueryData(categoryContentQuery(params.slug)).catch(error=>{console.error('Category editorial unavailable',params.slug,error instanceof Error?error.message:error);return null;}):Promise.resolve(null),loadPageEditorial(context.queryClient,'categoria',params.slug),context.queryClient.ensureQueryData(listingGuidesQuery(category.name,null)).catch(()=>[])]);
  // Texts, FAQ and guides are optional: when they fail to load the products still open.
  return {editorial,pageText,guides};
 },
 head:({params,match,loaderData})=>{const category=categoryBySlug(params.slug);if(category){const head=applyEditorialRobots(categoryHead(category.label,category.slug,match.search.pagina,hasListingFilters(match.search)),loaderData?.pageText.indexable===true);return {...head,scripts:[...head.scripts,...(showCategoryContent(match.search.pagina)?copyFaqHead(CATEGORY_COPY[params.slug]):[])]};}return {meta:[{title:'Categoria não encontrada | Compare e Compre'},{name:'description',content:'Esta categoria não está disponível no Compare e Compre.'},{property:'og:title',content:'Categoria não encontrada | Compare e Compre'},{property:'og:description',content:'Esta categoria não está disponível.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'},{name:'robots',content:'noindex'}]};},
 errorComponent:CategoryError,
 notFoundComponent:()=> <main className="mx-auto max-w-3xl px-5 py-20"><h1 className="text-2xl font-bold">Página não encontrada</h1><p className="mt-3 text-muted-foreground">Esta categoria não existe.</p><Button asChild className="mt-5"><a href="/">Voltar ao início</a></Button></main>,
 component:CategoryPage,
});
function CategoryError({reset}:ErrorComponentProps){const router=useRouter();return <main className="mx-auto max-w-3xl px-5 py-20"><h1 className="text-2xl font-bold">Não foi possível carregar a categoria</h1><Button onClick={()=>{void router.invalidate();reset();}} className="mt-5">Tentar novamente</Button></main>;}
function CategoryPage(){
 const {slug}=Route.useParams(),search=Route.useSearch(),navigate=useNavigate();
 const {editorial,pageText,guides}=Route.useLoaderData();
 const category=categoryBySlug(slug)!;
 const {data:taxonomy}=useSuspenseQuery(departmentTaxonomyQuery());
 const {data}=useSuspenseQuery(departmentListing(category.name,search));
 const go=(next:CategorySearch)=>{void navigate(departmentTarget(slug,next,taxonomy));};
 return <div className="min-h-screen bg-background"><Header initialTerm="" onSearch={q=>{void navigate({to:'/busca',search:{q}});}}/><main><SearchResults categoryMode introduction={showCategoryContent(search.pagina)&&editorial&&!pageText.html?<CategoryIntroduction key={slug} text={CATEGORY_COPY[slug]?.introduction??editorial.content?.introduction??''} more={CATEGORY_COPY[slug]?.more}/>:undefined} term={category.label} offers={data.offers} filters={[]} sort={categorySort(search.ordem)} page={search.pagina??1} total={data.total} pageSize={PAGE_SIZE} isLoading={false} activeFilters={[]} onToggleFilter={()=>{}}
  topBanner={<div className="mb-6"><CategoryBanners department={category.name} label={category.label} slug={slug} introduction={CATEGORY_COPY[slug]?.introduction??editorial?.content?.introduction??''}/></div>}
  beforeResults={<div className="mb-6"><SubcategoryRow department={category.name} slug={slug} types={taxonomy.find(d=>d.slug===slug)?.types??[]}/></div>}
  afterResults={(search.pagina??1)===1?<><PageEditorialText html={pageText.html}/><BuyingGuides posts={guides}/></>:undefined}
  listingFilters={<ListingFilters facets={data.facets} selection={data.selection} onChange={change=>go(applyListingChange(search,change,category.name))}/>} filterCount={activeFilterCount(search)} onClearFilters={()=>go(clearListingFilters(search))}
  mobileListingPanel={<StagedListingPanel search={search} initial={data} department={category.name} queryFor={draft=>departmentListing(category.name,draft)} clear={clearListingFilters} onApply={go}/>}
  onSort={sort=>go({...search,ordem:sort==='price_asc'?'menor-preco':sort==='price_desc'?'maior-preco':undefined,pagina:1})} onPage={page=>go({...search,pagina:page})} pageHref={page=>categoryHref(slug,{...search,pagina:page})}/>{showCategoryContent(search.pagina)&&editorial&&<CategoryEditorial name={category.label} copy={pageText.html?null:CATEGORY_COPY[slug]??(editorial.content?{introduction:'',more:'',checklistTitle:'',checklist:[],checklistNote:null,faq:editorial.content.faq}:null)} guides={[]}/>}</main><SiteFooter/></div>;
}
