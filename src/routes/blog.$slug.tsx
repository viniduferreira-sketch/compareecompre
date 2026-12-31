import {createFileRoute,redirect} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {BlogArticlePage,BlogMissing,BlogError} from '@/components/blog/BlogPages';
import {blogArticleQuery} from '@/lib/blog-public.queries';
import {articleHead,RETIRED_BLOG_POST_SLUGS} from '@/lib/blog-public';
import {blogCommentsQuery} from '@/lib/blog-comments.queries';
export const Route=createFileRoute('/blog/$slug')({staticData:{sitemap:true},beforeLoad:({params})=>{const target=RETIRED_BLOG_POST_SLUGS[params.slug];if(target)throw redirect({to:'/blog/$slug',params:{slug:target},statusCode:301});},loader:async({context,params})=>{const [article]=await Promise.all([context.queryClient.ensureQueryData(blogArticleQuery(params.slug)),context.queryClient.ensureQueryData(blogCommentsQuery(params.slug)).catch(()=>null)]);return article;},head:({loaderData})=>articleHead(loaderData?.post),errorComponent:BlogError,notFoundComponent:BlogMissing,component:Page});
function Page(){const {slug}=Route.useParams();const {data}=useSuspenseQuery(blogArticleQuery(slug));return <BlogArticlePage {...data}/>;}