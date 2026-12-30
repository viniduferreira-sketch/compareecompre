import { createFileRoute } from "@tanstack/react-router";
import { outboundClickSchema } from "@/lib/outbound-clicks";
import { couponIdFromCode, productNetwork, toObjectId } from "@/lib/product-code";

export const Route = createFileRoute("/api/public/outbound-click")({
  staticData: { sitemap: false },
  server: { handlers: { POST: async ({ request }) => {
    const headers = { "Cache-Control": "no-store" };
    // Public anonymous intake: authorize the app origin, not a visitor identity.
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    const allowed = new Set([new URL(request.url).origin, "https://compareecompre.com", "https://www.compareecompre.com", "https://compareecompre.lovable.app", "https://id-preview--257b71df-dcb0-431d-b3aa-761b624fd528.lovable.app"]);
    if (!origin || !allowed.has(origin) || (site && site !== "same-origin" && site !== "none")) return new Response(null, { status: 403, headers });
    if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 415, headers });
    try {
      // Bound streamed input too: Content-Length alone is caller-controlled.
      const reader = request.body?.getReader();
      if (!reader) return new Response(null, { status: 400, headers });
      let size = 0;
      const chunks: Uint8Array[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 2048) { await reader.cancel(); return new Response(null, { status: 413, headers }); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      const parsed = outboundClickSchema.safeParse(JSON.parse(new TextDecoder().decode(bytes)));
      if (!parsed.success) return new Response(null, { status: 400, headers });
      // The page sends the site's own product code; the stored record keeps the internal ID and network as before.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const couponId = couponIdFromCode(parsed.data.offer_id);
      const objectID = couponId ?? toObjectId(parsed.data.offer_id);
      let source = parsed.data.source === "telegram" ? "telegram" : productNetwork(objectID) ?? parsed.data.source;
      if (!source && couponId) {
        const coupon = await supabaseAdmin.from("partner_coupons").select("source").eq("id", couponId).maybeSingle();
        source = coupon.data?.source as typeof source;
      }
      if (!source) return new Response(null, { status: 400, headers });
      const { data, error } = await supabaseAdmin.rpc("record_outbound_click", { payload: { ...parsed.data, offer_id: objectID, source } });
      return new Response(null, { status: error ? 503 : data ? 204 : 429, headers });
    } catch { return new Response(null, { status: 400, headers }); }
  } } },
});