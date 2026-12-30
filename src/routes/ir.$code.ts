import { createFileRoute } from '@tanstack/react-router';
import { objectIdFromCode } from '@/lib/product-code';
import { storefrontIdentity, type StorefrontRecord } from '@/lib/storefront-record';

/**
 * "Ir à loja": the site's own outbound address. The page only knows /ir/<code>; the partner link is looked up
 * and answered here, on the server, so it never appears in the page, its embedded data or the browser's requests
 * before the click. Not indexed (robots.txt and X-Robots-Tag); links to it carry rel="sponsored nofollow".
 * Clicks keep being counted by the existing anonymous beacon on the button.
 */
export const Route = createFileRoute('/ir/$code')({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
        const home = new URL('/', request.url).toString();
        const objectID = objectIdFromCode(params.code);
        if (!objectID) return new Response(null, { status: 302, headers: { ...headers, Location: home } });
        try {
          const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
          const { data } = await supabaseAdmin.from('partner_catalog').select('record').eq('object_id', objectID).maybeSingle();
          const record = (data?.record ?? null) as (StorefrontRecord & Record<string, unknown>) | null;
          // Awin rows keep the feed's deep link next to affiliateUrl (normally the same link); the deep link wins, as before.
          const deepLink = typeof record?.['aw_deep_link'] === 'string' ? record['aw_deep_link'] : '';
          let target = record ? deepLink || storefrontIdentity(record).affiliateUrl : '';
          if (!target && /^MLB\d+$/i.test(objectID)) {
            const { withAffiliate } = await import('@/lib/search-offers.functions');
            target = withAffiliate(`https://www.mercadolivre.com.br/p/${objectID}`);
          }
          const url = target ? new URL(target) : null;
          if (!url || url.protocol !== 'https:') return new Response(null, { status: 302, headers: { ...headers, Location: home } });
          return new Response(null, { status: 302, headers: { ...headers, Location: url.toString() } });
        } catch {
          return new Response(null, { status: 302, headers: { ...headers, Location: home } });
        }
      },
    },
  },
});
