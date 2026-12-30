import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/price-alerts")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
        const authError = await authenticateCronRequest(request);
        if (authError) return authError;
        try {
          const { checkPriceAlerts, deleteExpiredPendingAlerts } = await import("@/lib/price-alert-check.server");
          const expiredPendingDeleted = await deleteExpiredPendingAlerts();
          const result = await checkPriceAlerts({ limit: 100 });
          return Response.json({ success: true, expiredPendingDeleted, ...result });
        } catch (error) {
          console.error("Scheduled price alert check failed", error);
          return Response.json({ success: false, error: "Não foi possível verificar os alertas." }, { status: 500 });
        }
      },
    },
  },
});
