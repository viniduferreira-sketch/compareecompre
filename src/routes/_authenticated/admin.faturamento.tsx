import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { adminHead } from "@/components/admin/admin-shared";
import { AdminAction } from "@/components/admin/AdminAction";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { AWIN_ACCOUNTS, NETWORK_LABEL, dailyCommission, goalProgress, monthKey, storeLines, totals, type Filters, type Network } from "@/lib/affiliate-earnings";
import { getEarningsDashboard, importMercadoLivreCsv, runEarningsSyncNow, saveMercadoLivreMonth, setMonthlyGoal } from "@/lib/affiliate-earnings.functions";

const earningsQuery = queryOptions({ queryKey: ["admin", "earnings"], queryFn: () => getEarningsDashboard() });
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const when = (v: string | null) => (v ? new Date(v).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "Nunca");
const STATUS = { pending: "Pendente", approved: "Aprovado", declined: "Recusado" } as const;
const select = "h-9 rounded-md border border-input bg-background px-2 text-sm";

function monthLabel(m: string) { const [y, mm] = m.split("-"); return new Date(Number(y), Number(mm) - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); }

function Faturamento() {
  const { data } = useSuspenseQuery(earningsQuery);
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ["admin", "earnings"] });
  const current = monthKey(new Date());
  const months = useMemo(() => { const out: string[] = []; const d = new Date(); for (let i = 0; i < 4; i++) out.push(monthKey(new Date(d.getFullYear(), d.getMonth() - i, 15))); return out; }, []);
  const [month, setMonth] = useState(current);
  const [filters, setFilters] = useState<Filters>({ network: "all", account: "all" });
  const [days, setDays] = useState<30 | 90>(30);
  const [goal, setGoal] = useState(String(data.goal));
  const lines = useMemo(() => storeLines(data.stats, data.transactions, month, filters), [data, month, filters]);
  const t = totals(lines);
  const daily = useMemo(() => dailyCommission(data.transactions, days, filters), [data, days, filters]);
  const txs = data.transactions.filter((x) => (filters.network === "all" || x.network === filters.network) && (filters.account === "all" || x.account === filters.account)).slice(0, 100);
  const earned = t.pending + t.approved;
  const accounts = filters.network === "awin" ? AWIN_ACCOUNTS : [];

  return <div className="space-y-8">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-2xl font-bold">Faturamento</h1><p className="text-sm text-muted-foreground">Comissões da Awin, Lomadee e Mercado Livre. Só administradores veem estes dados.</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Mês" className={select} value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select>
        <select aria-label="Rede" className={select} value={filters.network} onChange={(e) => setFilters({ network: e.target.value as Network | "all", account: "all" })}><option value="all">Todas as redes</option>{(Object.keys(NETWORK_LABEL) as Network[]).map((n) => <option key={n} value={n}>{NETWORK_LABEL[n]}</option>)}</select>
        <select aria-label="Conta" className={select} disabled={!accounts.length} value={filters.account} onChange={(e) => setFilters({ ...filters, account: e.target.value })}><option value="all">Todas as contas</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select>
      </div>
    </header>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {([["Pendente", brl(t.pending)], ["Aprovado", brl(t.approved)], ["Recusado", brl(t.declined)], ["Cliques", `${t.clicks.toLocaleString("pt-BR")}`], ["Vendas", t.sales.toLocaleString("pt-BR")]] as const).map(([l, v]) => <article key={l} className="rounded-lg border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{l}</p><strong className="mt-2 block text-2xl">{v}</strong>{l === "Cliques" && <p className="mt-1 text-xs text-muted-foreground">Sem a Lomadee, que não informa cliques. Conversão: {pct(t.conversion)}</p>}</article>)}
    </section>

    <section className="rounded-lg border border-border p-4">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-sm font-semibold">Meta de {monthLabel(month)}</h2><p className="text-sm text-muted-foreground">{brl(earned)} de {brl(data.goal)} (pendente + aprovado) · {pct(goalProgress(earned, data.goal))}</p></div>
        <div className="flex items-start gap-2"><Input aria-label="Meta mensal em reais" className="w-32" inputMode="decimal" value={goal} onChange={(e) => setGoal(e.target.value)} />
          <AdminAction writes size="sm" description="Troca o valor da meta mensal usado na barra de progresso." onClick={async () => { const v = Number(goal.replace(",", ".")); if (!Number.isFinite(v) || v < 0) throw new Error("Informe um valor válido."); await setMonthlyGoal({ data: { goal: v } }); toast.success("Meta salva."); await refresh(); }}>Salvar meta</AdminAction></div>
      </div>
      <Progress value={goalProgress(earned, data.goal) * 100} />
    </section>

    <section className="overflow-x-auto">
      <h2 className="mb-3 text-sm font-semibold">Por loja e rede · {monthLabel(month)}</h2>
      <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr>{["Loja", "Rede", "Cliques", "Vendas", "Conversão", "Comissão", "Aprovação"].map((h) => <th key={h} className="border-b border-border p-2">{h}</th>)}</tr></thead>
        <tbody>{lines.length ? lines.map((l) => <tr key={`${l.network}${l.store}`} className="border-b border-border">
          <td className="p-2">{l.store}</td><td className="p-2">{NETWORK_LABEL[l.network]}</td>
          <td className="p-2">{l.clicks === null ? <span className="text-muted-foreground">não informado pela rede</span> : l.clicks.toLocaleString("pt-BR")}</td>
          <td className="p-2">{l.sales}</td><td className="p-2">{pct(l.conversion)}</td><td className="p-2">{brl(l.commission)}</td><td className="p-2">{pct(l.approval)}</td></tr>)
          : <tr><td colSpan={7} className="p-4 text-muted-foreground">Nenhum clique ou venda registrado neste mês para o filtro escolhido.</td></tr>}</tbody></table>
      <p className="mt-2 text-xs text-muted-foreground">Comissão = pendente + aprovada. Aprovação = aprovada ÷ (aprovada + recusada).</p>
    </section>

    <section>
      <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Comissão por dia</h2>
        <select aria-label="Período do gráfico" className={select} value={days} onChange={(e) => setDays(Number(e.target.value) as 30 | 90)}><option value={30}>30 dias</option><option value={90}>90 dias</option></select></div>
      <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={daily}><CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} /><YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} /><Tooltip formatter={(v) => brl(Number(v))} /><Bar name="Comissão" dataKey="value" fill="var(--primary)" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>
      <p className="text-xs text-muted-foreground">Usa as transações (Awin, Lomadee e CSV do Mercado Livre). Lançamentos mensais não têm dia e ficam fora do gráfico.</p>
    </section>

    <section className="overflow-x-auto">
      <h2 className="mb-3 text-sm font-semibold">Transações recentes</h2>
      <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr>{["Data", "Rede", "Conta", "Loja", "Venda", "Comissão", "Status"].map((h) => <th key={h} className="border-b border-border p-2">{h}</th>)}</tr></thead>
        <tbody>{txs.length ? txs.map((x) => <tr key={`${x.network}${x.account}${x.external_id}`} className="border-b border-border"><td className="p-2">{new Date(x.transaction_date).toLocaleDateString("pt-BR")}</td><td className="p-2">{NETWORK_LABEL[x.network]}</td><td className="p-2">{x.account || "—"}</td><td className="p-2">{x.store}</td><td className="p-2">{brl(x.sale_amount)}</td><td className="p-2">{brl(x.commission)}</td><td className="p-2">{STATUS[x.status]}</td></tr>)
          : <tr><td colSpan={7} className="p-4 text-muted-foreground">Nenhuma transação nos últimos 90 dias.</td></tr>}</tbody></table>
    </section>

    <section className="grid gap-6 lg:grid-cols-2">
      <MlCsv onDone={refresh} />
      <MlMonth onDone={refresh} />
    </section>

    <section>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3"><h2 className="text-sm font-semibold">Última atualização de cada fonte</h2>
        <AdminAction size="sm" variant="outline" description="Busca agora as duas contas Awin e a Lomadee (últimos 90 dias). Roda sozinho 4 vezes por dia." onClick={async () => { const r = await runEarningsSyncNow(); const bad = r.results.filter((x) => !x.ok); bad.length ? toast.error(`Falhou: ${bad.map((b) => b.key).join(", ")}`) : toast.success("Fontes atualizadas."); await refresh(); }}>Atualizar agora</AdminAction></div>
      <ul className="divide-y divide-border rounded-lg border border-border text-sm">{data.sources.map((s) => <li key={s.key} className="flex flex-wrap justify-between gap-2 p-3"><span>{s.label}</span><span className="text-muted-foreground">{when(s.last_success_at)}{s.last_error && <span className="ml-2 text-destructive">Última tentativa falhou: {s.last_error}</span>}</span></li>)}</ul>
    </section>
  </div>;
}

function MlCsv({ onDone }: { onDone: () => Promise<void> }) {
  const [file, setFile] = useState<File | null>(null);
  return <article className="rounded-lg border border-border p-4"><h2 className="mb-1 text-sm font-semibold">Mercado Livre · enviar CSV</h2><p className="mb-3 text-xs text-muted-foreground">Relatório do painel de afiliados. Precisa ter colunas de data e comissão; status, pedido, valor e loja são lidos quando existem. Reenviar o mesmo arquivo não duplica linhas com número de pedido.</p>
    <input aria-label="Arquivo CSV" type="file" accept=".csv,text/csv" className="mb-3 block text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
    <AdminAction writes size="sm" disabled={!file} description="Grava as linhas do CSV como transações do Mercado Livre." onClick={async () => { if (!file) return; const r = await importMercadoLivreCsv({ data: { csv: await file.text() } }); if (r.error) throw new Error(r.error); toast.success(`${r.imported} linhas importadas${r.skipped ? `, ${r.skipped} ignoradas sem data` : ""}.`); await onDone(); }}>Importar CSV</AdminAction></article>;
}

function MlMonth({ onDone }: { onDone: () => Promise<void> }) {
  const [f, setF] = useState({ month: new Date().toISOString().slice(0, 7), clicks: "", sales: "", commission: "", status: "pending" as "pending" | "approved" | "declined" });
  return <article className="rounded-lg border border-border p-4"><h2 className="mb-1 text-sm font-semibold">Mercado Livre · lançamento mensal</h2><p className="mb-3 text-xs text-muted-foreground">Substitui o CSV do mesmo mês nos totais, para não somar duas vezes. Lançar de novo o mesmo mês atualiza o valor.</p>
    <div className="mb-3 grid grid-cols-2 gap-2">
      <label className="text-xs">Mês<Input type="month" value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })} /></label>
      <label className="text-xs">Status<select className={`${select} w-full`} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as typeof f.status })}><option value="pending">Pendente</option><option value="approved">Aprovado</option><option value="declined">Recusado</option></select></label>
      <label className="text-xs">Cliques<Input inputMode="numeric" value={f.clicks} onChange={(e) => setF({ ...f, clicks: e.target.value })} /></label>
      <label className="text-xs">Vendas<Input inputMode="numeric" value={f.sales} onChange={(e) => setF({ ...f, sales: e.target.value })} /></label>
      <label className="col-span-2 text-xs">Comissão (R$)<Input inputMode="decimal" value={f.commission} onChange={(e) => setF({ ...f, commission: e.target.value })} /></label>
    </div>
    <AdminAction writes size="sm" description="Grava o resumo do mês do Mercado Livre." onClick={async () => { await saveMercadoLivreMonth({ data: { month: f.month, clicks: Number(f.clicks || 0), sales: Number(f.sales || 0), commission: Number(f.commission.replace(",", ".") || 0), status: f.status } }); toast.success("Mês salvo."); await onDone(); }}>Salvar mês</AdminAction></article>;
}

export const Route = createFileRoute("/_authenticated/admin/faturamento")({
  staticData: { sitemap: false },
  head: () => adminHead("Faturamento", "Comissões privadas das redes de afiliados."),
  loader: ({ context }) => context.queryClient.ensureQueryData(earningsQuery),
  component: Faturamento,
});
