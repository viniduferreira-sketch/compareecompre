import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/jobs/sync-affiliate-earnings")({
  staticData: { sitemap: false },
  server: { handlers: { POST: async ({ request }) => {
    const authFailure = await authenticateCronRequest(request);
    if (authFailure) return authFailure;
    const { syncAffiliateEarnings } = await import("@/lib/affiliate-sync.server");
    return Response.json({ results: await syncAffiliateEarnings() });
  } } },
});
