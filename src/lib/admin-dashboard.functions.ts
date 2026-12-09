import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const metricsSchema = z.object({ clicks7: z.number(), clicks30: z.number(), subscribers: z.number(), daily: z.array(z.object({ label: z.string(), count: z.number() })) });
export const getAdminDashboard = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const role = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Acesso restrito ao administrador.");
  const [metrics, ...histories] = await Promise.all([context.supabase.rpc("admin_dashboard_metrics"), ...["awin", "lomadee", "mercadolivre"].map((source) => context.supabase.from("catalog_imports").select("id,source,status,created_at,catalog_import_batches(indexed,skipped)").eq("source", source).order("created_at", { ascending: false }).limit(20))]);
  if (metrics.error || histories.some((result) => result.error)) throw new Error("Não foi possível ler os indicadores.");
  const catalog = await context.supabase.rpc("admin_catalog_summary");
  if (catalog.error) throw new Error("Não foi possível ler o resumo do catálogo.");
  const bucketSchema = z.array(z.object({ label: z.string(), count: z.number() }));
  const summary = z.object({ total: z.number(), activeStores: z.number(), sources: bucketSchema, stores: bucketSchema, distribution: bucketSchema, catalogUpdatedAt: z.string() }).parse(catalog.data);
  return { ...metricsSchema.parse(metrics.data), ...summary, histories: histories.flatMap((result) => (result.data ?? []).map(({ catalog_import_batches, ...job }) => ({ ...job, accepted: catalog_import_batches.reduce((n,b) => n+b.indexed,0), discarded: catalog_import_batches.reduce((n,b) => n+b.skipped,0) }))), checkedAt: new Date().toISOString() };
});
export const getAdminCoupons = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  setResponseHeader("Cache-Control", "no-store");
  const role = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Acesso restrito ao administrador.");
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const rows: Array<{ id: string; store: string; source: string; title: string; code: string; starts_at: string | null; expires_at: string | null; status: string }> = [];
  for (let from=0;;from+=1000) { const result = await db.from("partner_coupons").select("id,store,source,title,code,starts_at,expires_at,status").order("id").range(from,from+999); if (result.error) throw new Error("Não foi possível ler os cupons."); rows.push(...result.data ?? []); if ((result.data ?? []).length<1000) break; }
  return rows;
});