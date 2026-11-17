import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";
import {
  isSitemapRouteIncluded,
  sitemapPathForLocation,
  sitemapStaticPaths,
  sitemapXML,
  type SitemapEntry,
} from "@/lib/sitemap";

import { fetchDepartmentTaxonomy } from '@/lib/listing-search.queries';
import { monitoredStores } from '@/lib/monitored-stores';
import { searchPublicProducts } from '@/lib/public-product-search';
import { productIndexability } from '@/lib/product-indexability';

const PRODUCT_ROUTE_ID = "/produto/$id";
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

  // Same persisted evidence and availability policy as product SSR metadata.
  const productRoute = router.routesById[PRODUCT_ROUTE_ID];
  if (isSitemapRouteIncluded(productRoute)) {
    const { readSitemapPriceHistories, browseSitemapProducts } = await import('@/lib/sitemap-products.server');
    const indexingNow = Date.now();
    const productPaths: string[] = [];
    let priceHistory: Map<string, Array<{ date: string; price: number; store: string }>> | undefined;
    // Hits that arrive before the small history read finishes wait here; afterwards each is decided immediately.
    let waiting: Array<Record<string, unknown> & { objectID: string }> = [];
    const decide = (hit: Record<string, unknown> & { objectID: string }) => {
      if (!productIndexability({ ...hit, price_history: priceHistory?.get(hit.objectID) ?? [] }, indexingNow).indexable) return;
      const location = router.buildLocation({
        to: "/produto/$id",
        params: { id: hit.objectID },
        search: () => ({}),
        hash: "",
      });
      const path = sitemapPathForLocation(router, location, PRODUCT_ROUTE_ID);
      if (path) productPaths.push(path);
    };
    await Promise.all([
      readSitemapPriceHistories().then((history) => {
        priceHistory = history;
        waiting.forEach(decide);
        waiting = [];
      }),
      browseSitemapProducts((hit) => { if (priceHistory) decide(hit); else waiting.push(hit); }),
    ]);
    for (const path of productPaths.sort()) entries.push({ path });
  }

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
