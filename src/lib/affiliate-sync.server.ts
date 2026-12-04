// Per-network adapters for the Faturamento panel. Tokens are read only here, on the server.
import { AWIN_ACCOUNTS, monthKey, normalizeStatus, type StatRow, type TxRow } from "./affiliate-earnings";
import { lomadeeRequests } from "./lomadee-client.server";

const DAY = 86400_000;
async function db() { return (await import("@/integrations/supabase/client.server")).supabaseAdmin; }
const iso = (d: Date) => d.toISOString().slice(0, 19);
const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** Awin allows 20 calls per minute per token; every call goes through this counter and spacing. */
function awinBudget() {
  let calls: number[] = [];
  return async function awinGet<T>(path: string): Promise<T> {
    const now = Date.now();
    calls = calls.filter((t) => now - t < 60_000);
    if (calls.length >= 20) await new Promise((r) => setTimeout(r, 60_000 - (now - calls[0]!) + 50));
    calls.push(Date.now());
    const token = process.env["AWIN_PUBLISHER_API_TOKEN"];
    if (!token) throw new Error("Token da Awin não configurado.");
    const res = await fetch(`https://api.awin.com${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
    if (!res.ok) { const body = await res.text(); console.error(`Awin ${res.status}: ${body}`); throw new Error(`A Awin recusou a consulta (${res.status}).`); }
    return res.json() as Promise<T>;
  };
}

type AwinAdvertiserRow = { advertiserId: number; advertiserName: string; clicks: number; pendingNo: number; pendingComm: number; confirmedNo: number; confirmedComm: number; declinedComm: number };
type AwinTx = { id: number; advertiserId: number; transactionDate: string; commissionStatus: string; saleAmount?: { amount: number }; commissionAmount?: { amount: number } };

async function syncAwinAccount(accountId: string, get: ReturnType<typeof awinBudget>, now: Date) {
  const start = new Date(now.getTime() - 90 * DAY);
  const names = new Map<number, string>();
  const stats: StatRow[] = [];
  // Advertiser report per calendar month (4 calls) so month cards keep clicks.
  for (let m = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); m <= now; m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1))) {
    const end = new Date(Math.min(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0), now.getTime()));
    const rows = await get<AwinAdvertiserRow[]>(`/publishers/${accountId}/reports/advertiser?startDate=${ymd(m)}&endDate=${ymd(end)}&region=BR&timezone=America/Sao_Paulo`);
    for (const r of rows) {
      names.set(r.advertiserId, r.advertiserName);
      stats.push({ network: "awin", account: accountId, store: r.advertiserName, period_month: ymd(m), clicks: r.clicks ?? 0, sales: (r.pendingNo ?? 0) + (r.confirmedNo ?? 0), pending_commission: r.pendingComm ?? 0, approved_commission: r.confirmedComm ?? 0, declined_commission: r.declinedComm ?? 0, origin: "api" });
    }
  }
  // Transactions: the API accepts at most 31 days per call (3 calls).
  const txs: TxRow[] = [];
  for (let from = start; from < now; from = new Date(from.getTime() + 30 * DAY)) {
    const to = new Date(Math.min(from.getTime() + 30 * DAY, now.getTime()));
    const rows = await get<AwinTx[]>(`/publishers/${accountId}/transactions/?startDate=${iso(from)}&endDate=${iso(to)}&timezone=America/Sao_Paulo&dateType=transaction`);
    for (const t of rows) txs.push({ network: "awin", account: accountId, external_id: String(t.id), store: names.get(t.advertiserId) ?? `Anunciante ${t.advertiserId}`, transaction_date: t.transactionDate, sale_amount: t.saleAmount?.amount ?? 0, commission: t.commissionAmount?.amount ?? 0, status: normalizeStatus(t.commissionStatus), origin: "api" });
  }
  const client = await db();
  if (stats.length) { const r = await client.from("affiliate_store_stats").upsert(stats.map((s) => ({ ...s, updated_at: now.toISOString() })), { onConflict: "network,account,store,period_month" }); if (r.error) throw r.error; }
  if (txs.length) { const r = await client.from("affiliate_transactions").upsert(txs.map((t) => ({ ...t, updated_at: now.toISOString() })), { onConflict: "network,account,external_id" }); if (r.error) throw r.error; }
  return { stats: stats.length, transactions: txs.length };
}

type LomadeeOrder = Record<string, any>;
const pick = (o: LomadeeOrder, keys: string[]) => { for (const k of keys) { const v = k.split(".").reduce<any>((a, p) => a?.[p], o); if (v !== undefined && v !== null && v !== "") return v; } return undefined; };

async function syncLomadee(now: Date) {
  const api = lomadeeRequests(30);
  const from = new Date(now.getTime() - 89 * DAY).toISOString(), to = now.toISOString();
  const txs: TxRow[] = [];
  for (let page = 1; page <= 25; page++) {
    const res = await api.call<{ data: LomadeeOrder[]; meta?: { totalPages?: number } }>(`/affiliate/orders?page=${page}&limit=100&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    for (const o of res.data ?? []) {
      const id = pick(o, ["id", "orderId", "code"]); const date = pick(o, ["createdAt", "date", "orderDate"]);
      if (!id || !date) continue;
      txs.push({ network: "lomadee", account: "", external_id: String(id), store: String(pick(o, ["organization.name", "brand.name", "store.name", "organizationName", "brandName", "storeName"]) ?? "Lomadee"), transaction_date: String(date), sale_amount: Number(pick(o, ["amount", "total", "value", "orderValue"]) ?? 0) || 0, commission: Number(pick(o, ["commission", "commissionValue", "commission.amount", "commissionAmount"]) ?? 0) || 0, status: normalizeStatus(pick(o, ["commissionStatus", "status"])), origin: "api" });
    }
    if (!res.meta?.totalPages || page >= res.meta.totalPages) break;
  }
  if (txs.length) { const r = await (await db()).from("affiliate_transactions").upsert(txs.map((t) => ({ ...t, updated_at: now.toISOString() })), { onConflict: "network,account,external_id" }); if (r.error) throw r.error; }
  return { transactions: txs.length };
}

async function track<T>(key: string, run: () => Promise<T>) {
  const client = await db(); const at = new Date().toISOString();
  await client.from("affiliate_sources").update({ last_attempt_at: at }).eq("key", key);
  try { const out = await run(); await client.from("affiliate_sources").update({ last_success_at: new Date().toISOString(), last_error: null }).eq("key", key); return { key, ok: true, ...out }; }
  catch (e) { const msg = e instanceof Error ? e.message : String(e); await client.from("affiliate_sources").update({ last_error: msg.slice(0, 300) }).eq("key", key); return { key, ok: false, error: msg }; }
}

export async function syncAffiliateEarnings() {
  const now = new Date(); const get = awinBudget(); const results = [];
  for (const a of AWIN_ACCOUNTS) results.push(await track(`awin:${a.id}`, () => syncAwinAccount(a.id, get, now)));
  results.push(await track("lomadee", () => syncLomadee(now)));
  return results;
}
export { monthKey };
