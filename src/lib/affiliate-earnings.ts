// Pure rules for the Faturamento panel: status mapping, CSV parsing and monthly aggregation.
export type Network = "awin" | "lomadee" | "mercadolivre";
export type EarningStatus = "pending" | "approved" | "declined";
export const NETWORK_LABEL: Record<Network, string> = { awin: "Awin", lomadee: "Lomadee", mercadolivre: "Mercado Livre" };
export const DEFAULT_MONTHLY_GOAL = 1621;
export const AWIN_ACCOUNTS = [{ id: "3171077", label: "3171077 (CNPJ)" }, { id: "3122101", label: "3122101 (PF)" }] as const;

export type TxRow = { network: Network; account: string; external_id: string; store: string; transaction_date: string; sale_amount: number; commission: number; status: EarningStatus; origin: "api" | "csv" | "manual" };
export type StatRow = { network: Network; account: string; store: string; period_month: string; clicks: number | null; sales: number; pending_commission: number; approved_commission: number; declined_commission: number; origin: "api" | "manual" };

/** Maps any partner status word to our three states; unknown wording stays pending rather than guessed approved. */
export function normalizeStatus(value: unknown): EarningStatus {
  const s = String(value ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/(declin|recus|cancel|rejeit|reject|delet|negad|estorn|invalid)/.test(s)) return "declined";
  if (/(approv|aprovad|confirm|pago|paid|valid|liberad|disponivel)/.test(s)) return "approved";
  return "pending";
}

export function monthKey(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const local = new Date(d.getTime() - 3 * 3600_000); // America/Sao_Paulo (no DST)
  return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, "0")}-01`;
}
export function dayKey(date: string): string { return new Date(new Date(date).getTime() - 3 * 3600_000).toISOString().slice(0, 10); }

/** Parses a BR or US formatted number ("1.234,56", "1234.56", "R$ 12,30"). */
export function parseMoney(value: unknown): number {
  let s = String(value ?? "").replace(/[^\d,.-]/g, "");
  if (!s) return 0;
  if (s.includes(",") && s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = []; let cur = ""; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (c === sep && !q) { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((v) => v.trim());
}
function parseDate(value: string): string | null {
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(value);
  if (br) return `${br[3]}-${br[2]!.padStart(2, "0")}-${br[1]!.padStart(2, "0")}T12:00:00-03:00`;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}T12:00:00-03:00`;
  return null;
}

/** Reads a Mercado Livre affiliate CSV by recognising columns by header words. */
export function parseEarningsCsv(text: string): { rows: Array<Omit<TxRow, "network" | "account" | "origin">>; skipped: number; error?: string } {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { rows: [], skipped: 0, error: "O arquivo não tem linhas de dados." };
  const sep = (lines[0]!.match(/;/g)?.length ?? 0) > (lines[0]!.match(/,/g)?.length ?? 0) ? ";" : ",";
  const head = splitCsvLine(lines[0]!, sep).map((h) => h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  const find = (re: RegExp) => head.findIndex((h) => re.test(h));
  const iDate = find(/data|date/), iComm = find(/comiss|commission|ganho/), iStatus = find(/status|situac/);
  const iSale = find(/valor.*(venda|pedido|compra)|sale|preco|total/), iId = find(/(^id$|pedido|order|transac|codigo)/), iStore = find(/loja|store|vendedor|produto|item/);
  if (iDate < 0 || iComm < 0) return { rows: [], skipped: 0, error: "Não encontrei as colunas de data e de comissão no cabeçalho." };
  const rows: Array<Omit<TxRow, "network" | "account" | "origin">> = []; let skipped = 0;
  lines.slice(1).forEach((line, index) => {
    const cells = splitCsvLine(line, sep);
    const date = parseDate(cells[iDate] ?? "");
    if (!date) { skipped++; return; }
    const commission = parseMoney(cells[iComm]);
    const store = (iStore >= 0 ? cells[iStore] : "") || "Mercado Livre";
    const external_id = (iId >= 0 && cells[iId]) || `csv:${date.slice(0, 10)}:${index}:${commission}`;
    rows.push({ external_id, store, transaction_date: date, commission, sale_amount: iSale >= 0 ? parseMoney(cells[iSale]) : 0, status: normalizeStatus(iStatus >= 0 ? cells[iStatus] : "") });
  });
  return { rows, skipped };
}

export type Filters = { network: Network | "all"; account: string | "all" };
const matches = (r: { network: Network; account: string }, f: Filters) => (f.network === "all" || r.network === f.network) && (f.account === "all" || r.account === f.account);

export type StoreLine = { network: Network; store: string; clicks: number | null; sales: number; pending: number; approved: number; declined: number; commission: number; conversion: number | null; approval: number | null };

/**
 * Builds month rows per store. Awin uses its advertiser report; Lomadee and Mercado Livre CSV are
 * summed from transactions; a manual Mercado Livre month replaces its CSV rows for that month.
 */
export function storeLines(stats: StatRow[], txs: TxRow[], month: string, f: Filters): StoreLine[] {
  const map = new Map<string, StoreLine>();
  const get = (network: Network, store: string) => {
    const k = `${network}|${store}`;
    let line = map.get(k);
    if (!line) { line = { network, store, clicks: null, sales: 0, pending: 0, approved: 0, declined: 0, commission: 0, conversion: null, approval: null }; map.set(k, line); }
    return line;
  };
  const manualMl = stats.some((s) => s.network === "mercadolivre" && s.origin === "manual" && s.period_month === month);
  for (const s of stats) {
    if (s.period_month !== month || !matches(s, f)) continue;
    const l = get(s.network, s.store);
    if (s.clicks !== null) l.clicks = (l.clicks ?? 0) + s.clicks;
    l.sales += s.sales; l.pending += s.pending_commission; l.approved += s.approved_commission; l.declined += s.declined_commission;
  }
  for (const t of txs) {
    if (t.network === "awin" || (t.network === "mercadolivre" && manualMl) || monthKey(t.transaction_date) !== month || !matches(t, f)) continue;
    const l = get(t.network, t.store || NETWORK_LABEL[t.network]);
    l.sales += 1; l[t.status] += t.commission;
  }
  return [...map.values()].map((l) => {
    const decided = l.approved + l.declined;
    return { ...l, commission: l.pending + l.approved, conversion: l.clicks ? l.sales / l.clicks : null, approval: decided > 0 ? l.approved / decided : null };
  }).sort((a, b) => b.commission - a.commission || b.sales - a.sales);
}

/** Conversion only counts networks that report clicks; networks without clicks are left out of both sides. */
export function totals(lines: StoreLine[]) {
  const withClicks = lines.filter((l) => l.clicks !== null);
  const clicks = withClicks.reduce((s, l) => s + (l.clicks ?? 0), 0);
  const salesWithClicks = withClicks.reduce((s, l) => s + l.sales, 0);
  return {
    pending: lines.reduce((s, l) => s + l.pending, 0), approved: lines.reduce((s, l) => s + l.approved, 0), declined: lines.reduce((s, l) => s + l.declined, 0),
    sales: lines.reduce((s, l) => s + l.sales, 0), clicks, conversion: clicks > 0 ? salesWithClicks / clicks : null,
  };
}

export function goalProgress(earned: number, goal: number): number { return goal > 0 ? Math.min(1, Math.max(0, earned / goal)) : 0; }

/** Daily commission (pending + approved) for the last `days` days, zero-filled. */
export function dailyCommission(txs: TxRow[], days: number, f: Filters, now = new Date()) {
  const out = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) out.set(dayKey(new Date(now.getTime() - i * 86400_000).toISOString()), 0);
  for (const t of txs) {
    if (t.status === "declined" || !matches(t, f)) continue;
    const k = dayKey(t.transaction_date);
    if (out.has(k)) out.set(k, (out.get(k) ?? 0) + t.commission);
  }
  return [...out].map(([day, value]) => ({ day, label: `${day.slice(8)}/${day.slice(5, 7)}`, value: Math.round(value * 100) / 100 }));
}
