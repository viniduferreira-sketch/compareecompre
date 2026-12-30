import { createFileRoute } from '@tanstack/react-router';
import { postLink, SHORT_CODE_PATTERN, type TelegramSource } from '@/lib/telegram-posts';

/** Short link of a Telegram post button: counts the click (sent posts only, anonymous) and redirects to the page with UTMs. */
export const Route = createFileRoute('/o/$code')({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const home = new URL('/', request.url).toString();
        if (!SHORT_CODE_PATTERN.test(params.code)) return Response.redirect(home, 302);
        const ua = request.headers.get('user-agent') ?? '';
        // Link-preview robots never count as clicks.
        const robot = /bot|crawler|spider|preview|facebookexternalhit|whatsapp|slurp/i.test(ua);
        const device = robot ? 'robot' : /mobi|android|iphone|ipad/i.test(ua) ? 'mobile' : 'desktop';
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { data, error } = await supabaseAdmin.rpc('resolve_telegram_link', { _code: params.code, _device: device });
        const row = data?.[0];
        if (error || !row) return Response.redirect(home, 302);
        return new Response(null, { status: 302, headers: { Location: postLink(row.page_path, row.source as TelegramSource, row.post_id, new URL(request.url).origin), 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      },
    },
  },
});
