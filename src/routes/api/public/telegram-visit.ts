import { createFileRoute } from "@tanstack/react-router";
import { telegramVisitSchema } from "@/lib/telegram-visit";

export const Route = createFileRoute("/api/public/telegram-visit")({
  staticData: { sitemap: false },
  server: { handlers: { POST: async ({ request }) => {
    const headers = { "Cache-Control": "no-store" };
    // Anonymous intake from our own pages only; the database keeps visits of posts that were really sent.
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    const allowed = new Set([new URL(request.url).origin, "https://compareecompre.com", "https://www.compareecompre.com", "https://compareecompre.lovable.app", "https://id-preview--257b71df-dcb0-431d-b3aa-761b624fd528.lovable.app"]);
    if (!origin || !allowed.has(origin) || (site && site !== "same-origin" && site !== "none")) return new Response(null, { status: 403, headers });
    const text = await request.text();
    if (text.length > 300) return new Response(null, { status: 413, headers });
    try {
      const parsed = telegramVisitSchema.safeParse(JSON.parse(text));
      if (!parsed.success) return new Response(null, { status: 400, headers });
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.rpc("record_telegram_visit", { _post_id: parsed.data.post_id, _device: parsed.data.device });
      return new Response(null, { status: error ? 503 : 204, headers });
    } catch { return new Response(null, { status: 400, headers }); }
  } } },
});
