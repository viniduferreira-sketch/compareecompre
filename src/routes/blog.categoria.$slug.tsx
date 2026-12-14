import {createFileRoute} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {BlogListing,BlogMissing,BlogError} from '@/components/blog/BlogPages';
import {blogListQuery} from '@/lib/blog-public.queries';
import {blogListHead,blogListSearch} from '@/lib/blog-public';
export const Route=createFileRoute('/blog/categoria/$slug')({staticData:{sitemap:true},validateSearch:(v:Record<string,unknown>):{pagina?:number;q?:string}=>blogListSearch(v),loaderDeps:({search})=>({page:search.pagina??1,q:search.q??''}),loader:({context,params,deps})=>context.queryClient.ensureQueryData(blogListQuery(deps.page,'category',params.slug,deps.q)),head:({loaderData,params,match})=>blogListHead(loaderData?.selected?.nome??params.slug.replace(/-/g,' '),`/blog/categoria/${params.slug}`,match.search.pagina??loaderData?.page,match.search.q),errorComponent:BlogError,notFoundComponent:BlogMissing,component:Page});
function Page(){const {slug}=Route.useParams();const {pagina,q}=Route.useSearch();const {data}=useSuspenseQuery(blogListQuery(pagina??1,'category',slug,q));return <BlogListing data={data} kind="category" slug={slug}/>;}