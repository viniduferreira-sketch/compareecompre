import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/api/public/hooks/facebook')({
  staticData: { sitemap: false },
  server: { handlers: { POST: async ({ request }) => {
    const { authenticateCronRequest } = await import('@/integrations/supabase/cron-auth');
    const denied = await authenticateCronRequest(request);
    if (denied) return denied;
    try {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const { facebookTick } = await import('@/lib/facebook.server');
      return Response.json({ success: true, ...(await facebookTick(supabaseAdmin)) });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível processar a fila.';
      console.error('Facebook queue:', message);
      return Response.json({ success: false, error: message }, { status: 500 });
    }
  } } },
});