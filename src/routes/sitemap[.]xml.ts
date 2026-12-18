import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";
import {
  sitemapStaticPaths,
  sitemapXML,
  type SitemapEntry,
} from "@/lib/sitemap";
import { blogCategoryStats, latestDate, staticPageLastmod } from "@/lib/sitemap-dates";
import { isBlogCategoryIndexable } from "@/lib/blog-public";

const SITEMAP_CACHE_MS = 60 * 60 * 1000;

type SitemapResult = { status: 200 | 404; body: string };
let cached: { expires: number; result: SitemapResult } | undefined;
let building: Promise<SitemapResult> | undefined;

async function buildSitemap(): Promise<SitemapResult> {
  const baseURL = 'https://compareecompre.com';
  const router = await getRouterInstance();
  const {blogPublicClient}=await import('@/lib/blog-public.server');
  const db=blogPublicClient(process.env['SUPABASE_URL']!,process.env['SUPABASE_PUBLISHABLE_KEY']!);
  const now=new Date().toISOString();
  const entries: SitemapEntry[] = [];
  const add=(path:string,lastmod?:string|null)=>{entries.push(lastmod?{path,lastmod}:{path});};

  // Articles first: their dates also date the pages that list them.
  const visiblePosts:{slug:string;atualizado_em:string|null;categoria_id:string|null}[]=[];
  for(let offset=0;;offset+=500){
    const posts=await db.from('posts').select('slug,atualizado_em,categoria_id').in('status',['publicado','agendado']).lte('publicado_em',now).order('id').range(offset,offset+499);
    if(posts.error)throw new Error('Não foi possível listar os artigos no sitemap.');
    visiblePosts.push(...(posts.data??[]));
    if((posts.data?.length??0)<500)break;
  }
  const blogUpdated=latestDate(...visiblePosts.map(post=>post.atualizado_em));

  // Offer pages change when a store import completes; a failed lookup only leaves their date out.
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const lastImport=await supabaseAdmin.from('catalog_imports').select('finished_at').eq('status','completed').not('finished_at','is',null).order('finished_at',{ascending:false}).limit(1).maybeSingle();
  const catalogUpdated=lastImport.error?undefined:lastImport.data?.finished_at;

  // The coupons page enters only while it has coupons; a failed check leaves it out.
  const {hasVisibleCoupons}=await import('@/lib/coupons.server');
  let couponsUpdated:string|undefined;
  if(await hasVisibleCoupons().catch(()=>false)){
    const lastCoupon=await db.from('partner_coupons').select('last_synced_at').eq('status','active').order('last_synced_at',{ascending:false}).limit(1).maybeSingle();
    couponsUpdated=lastCoupon.data?.last_synced_at;
    add('/cupons',staticPageLastmod('/cupons',{coupons:couponsUpdated}));
  }

  const sources={catalog:catalogUpdated,blog:blogUpdated,coupons:couponsUpdated};
  for(const path of sitemapStaticPaths(router))add(path,staticPageLastmod(path,sources));

  // Category, subcategory and store pages enter only with an editorial text of 150+ words; the date is the text's.
  const {listEditorialPages}=await import('@/lib/editorial-pages.server');
  for(const page of await listEditorialPages())if(page.indexable)add(page.path,page.updatedAt);

  // Product URLs are intentionally excluded, even for individually authorized indexing exceptions.

  for(const post of visiblePosts)add(`/blog/${post.slug}`,post.atualizado_em);
  // Blog tag pages are noindex,follow. A blog category is listed only from 3 visible articles; below that its page is noindex, follow.
  const categoryStats=blogCategoryStats(visiblePosts);
  for(let offset=0;;offset+=500){
    const rows=await db.from('categorias').select('id,slug').order('id').range(offset,offset+499);
    if(rows.error)throw new Error('Não foi possível listar as seleções do Blog no sitemap.');
    for(const row of rows.data??[]){const stats=categoryStats.get(row.id);if(stats&&isBlogCategoryIndexable(stats.count))add(`/blog/categoria/${row.slug}`,stats.lastmod);}
    if((rows.data?.length??0)<500)break;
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
