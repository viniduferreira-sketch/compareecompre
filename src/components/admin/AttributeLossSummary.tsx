import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { getAttributeLossSummary } from "@/lib/admin-import.functions";

const names: Record<string, string> = { awin: "Awin", lomadee: "Lomadee", mercadolivre: "Mercado Livre" };
const pct = (value: number) => `${(value * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

/** Per source: products of types with attribute filters checked on the latest import, how many came without attributes and how many lost them. */
const lossQuery = { queryKey: ["admin", "attribute-loss"], queryFn: () => getAttributeLossSummary(), staleTime: 60_000 };
function LossAlerts({ rows }: { rows: Array<{ source: string; alert: boolean; latest: { lostShare: number }; examples: Array<{ title: string }> }> }) {
  return <>{rows.filter(row => row.alert).map(row => <div key={row.source} role="alert" className="mt-4 flex gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"><AlertTriangle className="mt-0.5 size-4 shrink-0" /><p><strong>{names[row.source]}:</strong> {pct(row.latest.lostShare)} dos produtos da última importação perderam atributos (limite 5%). {row.examples.length ? `Exemplos: ${row.examples.map(e => e.title).join(" · ")}` : ""}</p></div>)}</>;
}
/** Warning only (overview page): shown when a source's latest import lost attributes on more than 5% of its products. */
export function AttributeLossAlert() {
  const { data } = useQuery(lossQuery);
  return <LossAlerts rows={data ?? []} />;
}
export function AttributeLossSummary() {
  const { data, isLoading, error } = useQuery(lossQuery);
  return <section className="mt-10 border-t border-border pt-7">
    <h2 className="text-lg font-bold">Atributos nas importações</h2>
    <p className="mt-1 text-xs text-muted-foreground">Produtos de tipos com filtro de atributo conferidos antes de cada gravação. “Perderam” = tinham atributos no site e ficariam sem nenhum.</p>
    <LossAlerts rows={data ?? []} />
    {isLoading ? <p className="mt-4 text-sm text-muted-foreground">Carregando…</p> : error ? <p className="mt-4 text-sm text-destructive">Não foi possível carregar a conferência.</p> :
      <div className="mt-4 overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-muted/60 text-muted-foreground"><tr>{["Fonte", "Última importação", "Conferidos", "Sem atributos", "Perderam", "Últimos 7 dias (perderam)"].map(t => <th key={t} className="p-3 font-medium">{t}</th>)}</tr></thead>
        <tbody>{(data ?? []).map(row => <tr key={row.source} className="border-t border-border bg-card"><td className="p-3 font-medium">{names[row.source]}</td><td className="p-3">{row.latestAt ? new Date(row.latestAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "Ainda sem registro"}</td><td className="p-3 tabular-nums">{row.latest.checked}</td><td className="p-3 tabular-nums">{row.latest.withoutAttributes}</td><td className={`p-3 tabular-nums ${row.alert ? "font-semibold text-destructive" : ""}`}>{row.latest.lost} ({pct(row.latest.lostShare)})</td><td className="p-3 tabular-nums">{row.week.lost} de {row.week.checked} ({pct(row.week.lostShare)})</td></tr>)}</tbody></table></div>}
  </section>;
}
