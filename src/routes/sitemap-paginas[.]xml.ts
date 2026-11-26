import { createFileRoute } from "@tanstack/react-router";
import { cachedSitemap } from "./sitemap[.]xml";

export const Route = createFileRoute("/sitemap-paginas.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        const result = await cachedSitemap();
        if (result.status === 404) return new Response(result.body, { status: 404, headers: { "Cache-Control": "no-store" } });
        return new Response(result.body, { headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" } });
      },
    },
  },
});
