import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/ml-pilot")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
        const authError = await authenticateCronRequest(request);
        if (authError) return authError;
        try {
          const { runMlPilot } = await import("@/lib/ml-pilot.server");
          // Bounded slice; work is saved per product, so an early cut never loses or repeats data.
          return Response.json({ success: true, ...(await runMlPilot({ budgetMs: 40_000, concurrency: 8 })) });
        } catch (error) {
          console.error("ML pilot run failed", error instanceof Error ? error.message : error);
          return Response.json({ success: false, error: "Não foi possível atualizar o piloto do Mercado Livre." }, { status: 500 });
        }
      },
    },
  },
});
