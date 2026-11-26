import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";
import {
  sitemapStaticPaths,
  sitemapXML,
  type SitemapEntry,
} from "@/lib/sitemap";

import { fetchDepartmentTaxonomy } from '@/lib/listing-search.queries';
import { monitoredStores } from '@/lib/monitored-stores';
import { searchPublicProducts } from '@/lib/public-product-search';
const SITEMAP_CACHE_MS = 60 * 60 * 1000;

type SitemapResult = { status: 200 | 404; body: string };
let cached: { expires: number; result: SitemapResult } | undefined;
let building: Promise<SitemapResult> | undefined;

async function buildSitemap(): Promise<SitemapResult> {
  const baseURL = 'https://compareecompre.com';
  const router = await getRouterInstance();
  const entries: SitemapEntry[] = sitemapStaticPaths(router).map((path) => ({ path }));

  // Departments with listed products and the types that have their own page (10+ products).
  for(const department of await fetchDepartmentTaxonomy()){
    if(!department.total)continue;
    entries.push({path:`/categoria/${department.slug}`});
    for(const type of department.types)if(type.page)entries.push({path:`/categoria/${department.slug}/${type.slug}`});
  }
  const {readPublicStoreIdentities}=await import('@/lib/public-store-identities.server');
  const [storeIdentities, storeCounts] = await Promise.all([
    readPublicStoreIdentities(), searchPublicProducts({limit:0,facets:['store']}),
  ]);
  for(const store of monitoredStores(storeIdentities,storeCounts.facets?.['store']??{}))entries.push({path:store.href});

  // Product URLs live in /sitemap-produtos-N.xml, listed by the sitemap index.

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

/** Pages sitemap (everything except products), reused by /sitemap-paginas.xml. */
export { cachedSitemap };

export const Route = createFileRoute("/sitemap.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        // Sitemap index: the existing pages sitemap plus one file per 45,000 indexable products.
        const { readSitemapProductList } = await import('@/lib/sitemap-products.server');
        const { productSitemapCount, sitemapIndexXML } = await import('@/lib/sitemap-product-list');
        const products = await readSitemapProductList();
        const paths = ['/sitemap-paginas.xml', ...Array.from({ length: productSitemapCount(products.length) }, (_, i) => `/sitemap-produtos-${i + 1}.xml`)];
        return new Response(sitemapIndexXML('https://compareecompre.com', paths), {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
});
