import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/telegram")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
        const authError = await authenticateCronRequest(request);
        if (authError) return authError;
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { telegramTick } = await import("@/lib/telegram.server");
          return Response.json({ success: true, ...(await telegramTick(supabaseAdmin)) });
        } catch (error) {
          console.error("Telegram queue tick failed", error);
          return Response.json({ success: false, error: "Não foi possível processar a fila do Telegram." }, { status: 500 });
        }
      },
    },
  },
});
