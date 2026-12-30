import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseEarningsCsv, type StatRow, type TxRow } from "./affiliate-earnings";

type Ctx = { supabase: any; userId: string };
async function assertAdmin(context: Ctx) {
  const role = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Acesso restrito ao administrador.");
}

export const getEarningsDashboard = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  setResponseHeader("Cache-Control", "no-store");
  const c = context as Ctx; await assertAdmin(c);
  const since = new Date(Date.now() - 120 * 86400_000).toISOString();
  const [stats, txs, sources, settings] = await Promise.all([
    c.supabase.from("affiliate_store_stats").select("network,account,store,period_month,clicks,sales,pending_commission,approved_commission,declined_commission,origin").gte("period_month", since.slice(0, 10)),
    c.supabase.from("affiliate_transactions").select("network,account,external_id,store,transaction_date,sale_amount,commission,status,origin").gte("transaction_date", since).order("transaction_date", { ascending: false }).limit(5000),
    c.supabase.from("affiliate_sources").select("key,label,last_attempt_at,last_success_at,last_error").order("key"),
    c.supabase.from("affiliate_settings").select("monthly_goal").eq("singleton", true).single(),
  ]);
  for (const r of [stats, txs, sources, settings]) if (r.error) throw new Error(r.error.message);
  const num = (v: unknown) => Number(v ?? 0);
  return {
    stats: (stats.data as any[]).map((s) => ({ ...s, clicks: s.clicks === null ? null : num(s.clicks), sales: num(s.sales), pending_commission: num(s.pending_commission), approved_commission: num(s.approved_commission), declined_commission: num(s.declined_commission) })) as StatRow[],
    transactions: (txs.data as any[]).map((t) => ({ ...t, sale_amount: num(t.sale_amount), commission: num(t.commission) })) as TxRow[],
    sources: sources.data as Array<{ key: string; label: string; last_attempt_at: string | null; last_success_at: string | null; last_error: string | null }>,
    goal: num(settings.data.monthly_goal),
  };
});

export const setMonthlyGoal = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ goal: z.number().min(0).max(10_000_000) }).parse(d))
  .handler(async ({ data, context }) => {
    const c = context as Ctx; await assertAdmin(c);
    const r = await c.supabase.from("affiliate_settings").update({ monthly_goal: data.goal, updated_at: new Date().toISOString() }).eq("singleton", true);
    if (r.error) throw new Error(r.error.message);
    return { ok: true };
  });

export const importMercadoLivreCsv = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ csv: z.string().min(1).max(5_000_000) }).parse(d))
  .handler(async ({ data, context }) => {
    const c = context as Ctx; await assertAdmin(c);
    const parsed = parseEarningsCsv(data.csv);
    if (parsed.error) return { imported: 0, skipped: parsed.skipped, error: parsed.error };
    const now = new Date().toISOString();
    const rows = parsed.rows.map((r) => ({ ...r, network: "mercadolivre", account: "", origin: "csv", updated_at: now }));
    for (let i = 0; i < rows.length; i += 500) {
      const r = await c.supabase.from("affiliate_transactions").upsert(rows.slice(i, i + 500), { onConflict: "network,account,external_id" });
      if (r.error) throw new Error(r.error.message);
    }
    await c.supabase.from("affiliate_sources").update({ last_attempt_at: now, last_success_at: now, last_error: null }).eq("key", "mercadolivre:csv");
    return { imported: rows.length, skipped: parsed.skipped };
  });

export const saveMercadoLivreMonth = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ month: z.string().regex(/^\d{4}-\d{2}$/), clicks: z.number().int().min(0), sales: z.number().int().min(0), commission: z.number().min(0), status: z.enum(["pending", "approved", "declined"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const c = context as Ctx; await assertAdmin(c);
    const now = new Date().toISOString();
    const r = await c.supabase.from("affiliate_store_stats").upsert({ network: "mercadolivre", account: "", store: "Mercado Livre", period_month: `${data.month}-01`, clicks: data.clicks, sales: data.sales,
      pending_commission: data.status === "pending" ? data.commission : 0, approved_commission: data.status === "approved" ? data.commission : 0, declined_commission: data.status === "declined" ? data.commission : 0, origin: "manual", updated_at: now }, { onConflict: "network,account,store,period_month" });
    if (r.error) throw new Error(r.error.message);
    await c.supabase.from("affiliate_sources").update({ last_attempt_at: now, last_success_at: now, last_error: null }).eq("key", "mercadolivre:manual");
    return { ok: true };
  });

export const runEarningsSyncNow = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await assertAdmin(context as Ctx);
  const { syncAffiliateEarnings } = await import("./affiliate-sync.server");
  return { results: await syncAffiliateEarnings() };
});
