import { queryOptions, useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getStorePromoClickReport } from "@/lib/store-promo.functions";

export const storePromoReportQuery = queryOptions({ queryKey: ["admin", "store-promo-clicks"], queryFn: () => getStorePromoClickReport(), refetchInterval: 30_000 });
const LABELS: Record<string, string> = { loja_cupom: "loja_cupom (cupons da loja)", loja_quedas: "loja_quedas (quedas de preço)", loja_generico: "loja_generico (cupons de outras lojas)" };

/** Clicks on the store-page promo block, by position and by store (last 30 days). */
export function StorePromoClickStats() {
  const { data, isPending, isError, refetch } = useQuery(storePromoReportQuery);
  return <section className="mt-10 border-t border-border pt-7" aria-labelledby="store-promo-clicks-heading">
    <div className="flex items-center justify-between gap-3"><h2 id="store-promo-clicks-heading" className="text-xl font-bold">Bloco das páginas de loja</h2><Button variant="outline" size="icon" aria-label="Atualizar cliques do bloco" onClick={() => { void refetch(); }}><RefreshCw className="size-4" /></Button></div>
    <p className="mt-2 text-sm text-muted-foreground">Cliques no bloco entre o cabeçalho da loja e a lista de produtos. Inclui links internos (cupons, quedas, produtos) e “Copiar código”; só “Ir para a loja” também conta em Cliques de saída.</p>
    {isPending ? <p className="py-5 text-muted-foreground">Carregando…</p> : isError || !data ? <p role="alert" className="py-5 text-destructive">Não foi possível consultar os cliques do bloco.</p> : <>
      <dl className="my-6 grid grid-cols-3 gap-3">{([{ label: "Hoje", count: data.today }, { label: "7 dias", count: data.days7 }, { label: "30 dias", count: data.days30 }]).map(({ label, count }) => <div key={label} className="border-l-2 border-primary pl-3"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-2xl font-bold tabular-nums">{count.toLocaleString("pt-BR")}</dd></div>)}</dl>
      <div className="grid gap-8 sm:grid-cols-2">
        <div><h3 className="mb-2 font-semibold">Por posição · 30 dias</h3>{data.placements.length ? <ul className="divide-y divide-border">{data.placements.map(r => <li key={r.label} className="flex justify-between gap-3 py-2 text-sm"><span>{LABELS[r.label] ?? r.label}</span><strong className="tabular-nums">{r.count.toLocaleString("pt-BR")}</strong></li>)}</ul> : <p className="text-sm text-muted-foreground">Nenhum clique registrado.</p>}</div>
        <div><h3 className="mb-2 font-semibold">Por ação · 30 dias</h3>{data.actions.length ? <ul className="divide-y divide-border">{data.actions.map(r => <li key={r.label} className="flex justify-between gap-3 py-2 text-sm"><span className="break-words">{r.label}</span><strong className="tabular-nums">{r.count.toLocaleString("pt-BR")}</strong></li>)}</ul> : <p className="text-sm text-muted-foreground">Nenhum clique registrado.</p>}</div>
      </div>
      <h3 className="mb-3 mt-8 font-semibold">Por loja · 30 dias</h3>
      {data.stores.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-border text-muted-foreground"><tr>{["Loja", "loja_cupom", "loja_quedas", "loja_generico", "Total"].map(l => <th key={l} className="p-2 font-medium">{l}</th>)}</tr></thead><tbody>{data.stores.map(s => <tr key={s.store_slug} className="border-b border-border"><td className="p-2"><a className="text-primary hover:underline" href={`/loja/${s.store_slug}`}>{s.store_slug}</a></td><td className="p-2 tabular-nums">{s.cupom}</td><td className="p-2 tabular-nums">{s.quedas}</td><td className="p-2 tabular-nums">{s.generico}</td><td className="p-2 font-semibold tabular-nums">{s.total}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">Nenhum clique registrado.</p>}
    </>}
  </section>;
}
