import {createFileRoute} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {BlogListing,BlogMissing,BlogError} from '@/components/blog/BlogPages';
import {blogListQuery} from '@/lib/blog-public.queries';
import {blogListHead,blogListSearch} from '@/lib/blog-public';
import {itemListStructuredData} from '@/lib/structured-data';
export const Route=createFileRoute('/blog/')({staticData:{sitemap:true},validateSearch:(v:Record<string,unknown>):{pagina?:number;q?:string}=>blogListSearch(v),loaderDeps:({search})=>({page:search.pagina??1,q:search.q??''}),loader:({context,deps})=>context.queryClient.ensureQueryData(blogListQuery(deps.page,undefined,undefined,deps.q)),head:({loaderData,match})=>({...blogListHead('Blog','/blog',match.search.pagina??loaderData?.page,match.search.q),scripts:match.search.q?[]:itemListStructuredData('Artigos do blog Compare e Compre',(loaderData?.posts??[]).map(post=>({name:post.titulo,path:`/blog/${post.slug}`})))}),errorComponent:BlogError,notFoundComponent:BlogMissing,component:Page});
function Page(){const {pagina,q}=Route.useSearch();const {data}=useSuspenseQuery(blogListQuery(pagina??1,undefined,undefined,q));return <BlogListing data={data}/>;}