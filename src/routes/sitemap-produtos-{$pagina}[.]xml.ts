import { createFileRoute } from "@tanstack/react-router";
import { sitemapXML } from "@/lib/sitemap";

export const Route = createFileRoute("/sitemap-produtos-{$pagina}.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ params }) => {
        const page = /^[1-9]\d{0,3}$/.test(params.pagina) ? Number(params.pagina) : 0;
        const { readSitemapProductList } = await import("@/lib/sitemap-products.server");
        const { productSitemapCount, productSitemapPage } = await import("@/lib/sitemap-product-list");
        const products = await readSitemapProductList();
        if (!page || page > productSitemapCount(products.length)) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
        const entries = productSitemapPage(products, page).map(p => ({ path: `/produto/${encodeURIComponent(p.id)}`, ...(p.lastmod ? { lastmod: p.lastmod } : {}) }));
        return new Response(sitemapXML("https://compareecompre.com", entries), {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
