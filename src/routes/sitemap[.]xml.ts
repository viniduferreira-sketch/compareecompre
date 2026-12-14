import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";
import {
  sitemapStaticPaths,
  sitemapXML,
  type SitemapEntry,
} from "@/lib/sitemap";

const SITEMAP_CACHE_MS = 60 * 60 * 1000;

type SitemapResult = { status: 200 | 404; body: string };
let cached: { expires: number; result: SitemapResult } | undefined;
let building: Promise<SitemapResult> | undefined;

async function buildSitemap(): Promise<SitemapResult> {
  const baseURL = 'https://compareecompre.com';
  const router = await getRouterInstance();
  const entries: SitemapEntry[] = sitemapStaticPaths(router).map((path) => ({ path }));

  // Category, subcategory and store pages enter only with an editorial text of 150+ words.
  const {listEditorialPages}=await import('@/lib/editorial-pages.server');
  for(const page of await listEditorialPages())if(page.indexable)entries.push({path:page.path});

  // The coupons page enters only while it has coupons; a failed check leaves it out.
  const {hasVisibleCoupons}=await import('@/lib/coupons.server');
  if(await hasVisibleCoupons().catch(()=>false))entries.push({path:'/cupons'});

  // Product URLs are intentionally excluded, even for individually authorized indexing exceptions.

  const {blogPublicClient}=await import('@/lib/blog-public.server');
  const db=blogPublicClient(process.env['SUPABASE_URL']!,process.env['SUPABASE_PUBLISHABLE_KEY']!);
  const now=new Date().toISOString();
  for(let offset=0;;offset+=500){
    const posts=await db.from('posts').select('slug,atualizado_em').in('status',['publicado','agendado']).lte('publicado_em',now).order('id').range(offset,offset+499);
    if(posts.error)throw new Error('Não foi possível listar os artigos no sitemap.');
    for(const post of posts.data??[])entries.push({path:`/blog/${post.slug}`,lastmod:post.atualizado_em});
    if((posts.data?.length??0)<500)break;
  }
  // Blog tag pages are noindex,follow, so only blog categories are listed.
  for(const [table,prefix] of [['categorias','categoria']] as const){
    for(let offset=0;;offset+=500){
      const rows=await db.from(table).select('slug').order('id').range(offset,offset+499);
      if(rows.error)throw new Error('Não foi possível listar as seleções do Blog no sitemap.');
      for(const row of rows.data??[])entries.push({path:`/blog/${prefix}/${row.slug}`});
      if((rows.data?.length??0)<500)break;
    }
  }
  if (entries.length === 0) {
    return {
      status: 404,
      body: 'No pages are included in this sitemap. Check route decisions and ancestor exclusions. Setting "exclude-subtree" on the root excludes the entire site.',
    };
  }
  return { status: 200, body: sitemapXML(baseURL, entries) };
}

/** One build per isolate per hour; concurrent requests share it, and a failed rebuild keeps serving the last good XML. */
async function cachedSitemap() {
  if (cached && cached.expires > Date.now()) return cached.result;
  building ??= buildSitemap()
    .then((result) => {
      if (result.status === 200) cached = { expires: Date.now() + SITEMAP_CACHE_MS, result };
      return result;
    })
    .catch((error) => {
      if (cached) {
        console.error('Sitemap rebuild failed; serving previous version.', error);
        return cached.result;
      }
      throw error;
    })
    .finally(() => { building = undefined; });
  return building;
}

export const Route = createFileRoute("/sitemap.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        const result = await cachedSitemap();
        if (result.status === 404) {
          return new Response(result.body, { status: 404, headers: { "Cache-Control": "no-store" } });
        }
        return new Response(result.body, {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
