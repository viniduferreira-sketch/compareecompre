import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { adminHead } from "@/components/admin/admin-shared";
import { Button } from "@/components/ui/button";
import { getProductPriceAlerts } from "@/lib/product-price-alerts.functions";

const PAGE = 100;
const alertsQuery = (offset: number) => queryOptions({ queryKey: ["admin", "product-price-alerts", offset], staleTime: 60000, queryFn: () => getProductPriceAlerts({ data: { offset } }) });
const brl = (value: number | null) => value === null ? "—" : Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const when = (value: string | null) => value ? new Date(value).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—";

function AlertSubscribers() {
  const [offset, setOffset] = useState(0);
  const { data } = useSuspenseQuery(alertsQuery(offset));
  return <>
    <p className="mb-5 text-sm text-muted-foreground">Pessoas que pediram aviso por e-mail quando o preço de um produto cair 5% ou mais. Só leitura: esta página não envia e-mails nem altera inscrições. {data.total.toLocaleString("pt-BR")} {data.total === 1 ? "alerta" : "alertas"} no total.</p>
    {data.rows.length === 0 ? <p className="rounded-md border border-border p-6 text-sm text-muted-foreground">Nenhum alerta criado ainda.</p> :
    <div className="overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[860px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-3 py-2">E-mail</th><th className="px-3 py-2">Produto</th><th className="px-3 py-2">Preço de referência</th><th className="px-3 py-2">Situação</th><th className="px-3 py-2">Criado em</th><th className="px-3 py-2">Último aviso</th></tr></thead>
      <tbody>{data.rows.map((row) => <tr key={row.id} className="border-t border-border align-top">
        <td className="px-3 py-2 break-all">{row.email}</td>
        <td className="px-3 py-2"><a href={`/produto/${row.product_id}`} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">{row.product_title}</a><p className="text-xs text-muted-foreground">{row.store}</p></td>
        <td className="px-3 py-2">{brl(row.reference_price)}</td>
        <td className="px-3 py-2">{row.status === "active" ? "Ativo" : row.status === "pending" ? "Aguardando confirmação" : `Cancelado ${when(row.cancelled_at)}`}</td>
        <td className="px-3 py-2">{when(row.created_at)}</td>
        <td className="px-3 py-2">{row.last_notified_at ? `${when(row.last_notified_at)} · ${brl(row.last_notified_price)}` : "Nenhum"}{row.notifications_sent > 1 ? ` (${row.notifications_sent} avisos)` : ""}</td>
      </tr>)}</tbody></table></div>}
    {data.total > PAGE && <div className="mt-4 flex gap-2"><Button variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Anteriores</Button><Button variant="outline" disabled={offset + PAGE >= data.total} onClick={() => setOffset(offset + PAGE)}>Próximos</Button></div>}
  </>;
}

export const Route = createFileRoute("/_authenticated/admin/alertas")({
  staticData: { sitemap: false },
  head: () => adminHead("Inscritos em alertas", "Lista privada de alertas de queda de preço por e-mail."),
  loader: ({ context }) => context.queryClient.ensureQueryData(alertsQuery(0)),
  component: AlertSubscribers,
});
