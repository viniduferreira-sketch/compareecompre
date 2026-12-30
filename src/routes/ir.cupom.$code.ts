import { createFileRoute } from '@tanstack/react-router';
import { couponIdFromCode } from '@/lib/product-code';

/** Coupon button: the provider's tracked link is looked up here, so the page never carries it. Not indexed. */
export const Route = createFileRoute('/ir/cupom/$code')({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
        const fallback = new URL('/ofertas', request.url).toString();
        const id = couponIdFromCode(params.code);
        if (!id) return new Response(null, { status: 302, headers: { ...headers, Location: fallback } });
        try {
          const { readVisibleCoupons } = await import('@/lib/coupons.server');
          const coupon = (await readVisibleCoupons()).find(c => c.id === id);
          const url = coupon?.affiliate_url ? new URL(coupon.affiliate_url) : null;
          if (!url || url.protocol !== 'https:') return new Response(null, { status: 302, headers: { ...headers, Location: fallback } });
          return new Response(null, { status: 302, headers: { ...headers, Location: url.toString() } });
        } catch {
          return new Response(null, { status: 302, headers: { ...headers, Location: fallback } });
        }
      },
    },
  },
});
