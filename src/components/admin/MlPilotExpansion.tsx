import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CheckCircle2, OctagonAlert, Pause, Play, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { AdminAction, useAdminConfirmation } from './AdminAction';
import { formatBRL } from '@/components/marketplace/OfferCard';
import { departmentLabel } from '@/lib/departments';
import { DEPARTMENT_STATE_LABEL } from '@/lib/ml-pilot-expansion';
import { approveExpansionDepartment, getExpansionStatus, setExpansionDailyLimit, setExpansionDepartment, setExpansionPaused } from '@/lib/ml-pilot-expansion.functions';

const when = (iso: string | null) => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : '—';
const num = (n: number) => n.toLocaleString('pt-BR');
const KEY = ['admin', 'ml-pilot-expansion'];

/** Automatic, gradual expansion of "Compare as ofertas": coverage per department, brakes, pause, per-department switch and approvals. */
export function MlPilotExpansion() {
  const client = useQueryClient();
  const confirm = useAdminConfirmation();
  const status = useServerFn(getExpansionStatus);
  const pause = useServerFn(setExpansionPaused);
  const saveLimit = useServerFn(setExpansionDailyLimit);
  const toggleDept = useServerFn(setExpansionDepartment);
  const approve = useServerFn(approveExpansionDepartment);
  const { data, isPending, isError } = useQuery({ queryKey: KEY, queryFn: () => status(), refetchInterval: 60_000 });
  const [limit, setLimit] = useState<string | null>(null);
  const refresh = () => client.invalidateQueries({ queryKey: KEY });

  return <section className="mt-10 border-t border-border pt-7" aria-labelledby="ml-expansion-heading">
    <h2 id="ml-expansion-heading" className="text-xl font-bold">Expansão automática do “Compare as ofertas”</h2>
    <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Um departamento por vez, na ordem da tabela. Antes de ligar, mede 200 produtos: só entra com pelo menos 60% no catálogo do Mercado Livre e 50% com oferta verde. No primeiro dia entram só 100 produtos e o departamento espera sua aprovação. Depois, até o limite diário, primeiro os mais acessados e, em seguida, os com maior diferença de preço entre ofertas. Moda só entra se for ligada aqui.</p>
    {isPending ? <p className="py-4 text-muted-foreground">Carregando…</p> : isError || !data ? <p role="alert" className="py-4 text-destructive">Não foi possível consultar a expansão.</p> : <>
      <div className={`my-5 rounded-lg border p-4 ${data.paused ? 'border-destructive/40 bg-destructive/5' : 'border-border'}`} role={data.paused ? 'alert' : undefined}>
        <p className="flex items-center gap-2 font-semibold">{data.paused ? <><OctagonAlert className="size-4 text-destructive" />Expansão pausada</> : <><Play className="size-4 text-primary" />Expansão em andamento</>}</p>
        {data.paused && <p className="mt-1 text-sm text-muted-foreground">{data.pauseReason} {data.pausedAt ? `(desde ${when(data.pausedAt)})` : ''}</p>}
        <p className="mt-1 text-xs text-muted-foreground">A atualização das ofertas já ligadas continua mesmo com a expansão pausada.</p>
        <div className="mt-3">
          <AdminAction writes variant={data.paused ? 'default' : 'outline'}
            description={data.paused ? 'Retoma a expansão na próxima rodada (até 5 minutos). Se algum freio ainda estiver acionado, ela pausa de novo e mostra o motivo.' : 'Pausa só a inclusão de produtos e departamentos novos. As ofertas já ligadas continuam sendo atualizadas e exibidas.'}
            onClick={async () => { await pause({ data: { paused: !data.paused } }); await refresh(); }}>
            {data.paused ? <><Play className="size-4" />Retomar expansão</> : <><Pause className="size-4" />Pausar expansão</>}
          </AdminAction>
        </div>
      </div>

      <h3 className="mt-6 font-semibold">Freios automáticos</h3>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {data.brakes.map(brake => <li key={brake.key} className={`rounded-md border p-3 text-sm ${brake.tripped ? 'border-destructive/50 bg-destructive/5' : 'border-border'}`}>
          <p className="font-medium">{brake.tripped ? '⚠ ' : ''}{brake.label}</p>
          <p className="text-xs text-muted-foreground">{brake.value} · pausa {brake.limit} · {brake.tripped ? <strong className="text-destructive">acionado</strong> : 'normal'}</p>
        </li>)}
      </ul>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <label className="text-sm"><span className="mb-1 block font-medium">Limite diário de produtos novos</span>
          <Input type="number" min={0} max={5000} className="w-32" value={limit ?? String(data.dailyLimit)} onChange={e => setLimit(e.target.value)} /></label>
        <AdminAction writes variant="outline" disabled={limit === null || limit === String(data.dailyLimit)}
          description="Salva o limite de produtos novos por dia. O ritmo efetivo volta a ser este valor; ele só cai sozinho se a atualização de 6 horas não terminar."
          onClick={async () => { const n = Number(limit); if (!Number.isInteger(n) || n < 0 || n > 5000) { toast.error('Use um número entre 0 e 5.000.'); return; } await saveLimit({ data: { limit: n } }); setLimit(null); await refresh(); }}>
          <Save className="size-4" />Salvar limite
        </AdminAction>
        <p className="text-xs text-muted-foreground">Ritmo efetivo hoje: <strong>{num(data.dailyLimitEffective)}</strong> por dia{data.dailyLimitEffective < data.dailyLimit ? ' (reduzido porque a atualização de 6 horas não terminou)' : ''}. Chamadas limitadas a 12 por segundo (60% do limite de 20).</p>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead><tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th className="py-2 pr-3">#</th><th className="py-2 pr-3">Departamento</th><th className="py-2 pr-3">Situação</th><th className="py-2 pr-3 text-right">Elegíveis</th>
            <th className="py-2 pr-3 text-right">Com bloco</th><th className="py-2 pr-3 text-right">Novos hoje</th><th className="py-2">Ligado</th></tr></thead>
          <tbody>{data.departments.map(d => <tr key={d.department} className="border-b border-border align-top">
            <td className="py-2 pr-3 tabular-nums text-muted-foreground">{d.position}</td>
            <td className="py-2 pr-3 font-medium">{departmentLabel(d.department)}</td>
            <td className="py-2 pr-3"><span>{d.enabled ? DEPARTMENT_STATE_LABEL[d.state] : 'Desligado'}</span>{d.state === 'gate' && d.enabled && <span className="text-xs text-muted-foreground"> · faltam {num(d.gatePending)}</span>}
              {d.note && <p className="max-w-xs text-xs text-muted-foreground">{d.note}</p>}</td>
            <td className="py-2 pr-3 text-right tabular-nums">{num(d.eligible)}</td>
            <td className="py-2 pr-3 text-right tabular-nums">{num(d.withBlock)}</td>
            <td className="py-2 pr-3 text-right tabular-nums">{num(d.newToday)}</td>
            <td className="py-2"><Switch checked={d.enabled} aria-label={`Ligar ${departmentLabel(d.department)}`} onCheckedChange={async checked => {
              const message = checked ? `Ligar ${departmentLabel(d.department)}? Ele entra na expansão na sua vez${d.state === 'gate_failed' ? ' e é medido de novo' : ''}; produtos já incluídos voltam a mostrar o bloco.` : `Desligar ${departmentLabel(d.department)}? O bloco some das páginas dele e as consultas param. Nada é apagado.`;
              if (!await confirm(message)) return;
              try { await toggleDept({ data: { department: d.department, enabled: checked } }); await refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : 'Não foi possível alterar.'); }
            }} /></td>
          </tr>)}</tbody>
        </table>
      </div>

      {Object.entries(data.reports).map(([department, examples]) => {
        const d = data.departments.find(row => row.department === department);
        return <div key={department} className="mt-6 rounded-lg border border-primary/40 p-4">
          <h3 className="font-semibold">Primeiro dia de {departmentLabel(department)}: aguardando sua aprovação</h3>
          <p className="mt-1 text-sm text-muted-foreground">Medição: {d?.gateMatched ?? 0} de {d?.gateSample ?? 0} no catálogo e {d?.gateGreen ?? 0} com oferta verde. Incluídos: {num(d?.included ?? 0)} produtos, {num(d?.withBlock ?? 0)} com bloco. Exemplos para conferir:</p>
          <ol className="mt-3 space-y-2 text-sm">
            {examples.map(example => <li key={example.objectId} className="border-l-2 border-border pl-3">
              <a href={`/produto/${example.objectId}`} target="_blank" rel="noreferrer" className="font-medium underline-offset-2 hover:underline">{example.title}</a>
              <p className="text-xs text-muted-foreground">Nossa oferta: {example.ourPrice ? formatBRL(example.ourPrice) : 'sem preço'} · Mercado Livre: {example.offers.length ? example.offers.map(o => `${o.seller} ${formatBRL(o.price)}`).join(' · ') : 'sem oferta verde agora'}</p>
            </li>)}
            {!examples.length && <li className="text-muted-foreground">Os produtos do primeiro dia ainda estão sendo incluídos.</li>}
          </ol>
          <div className="mt-3"><AdminAction writes description={`Libera a expansão completa de ${departmentLabel(department)} no ritmo diário. Os próximos departamentos seguem depois que este terminar.`}
            onClick={async () => { await approve({ data: { department } }); await refresh(); }}><CheckCircle2 className="size-4" />Aprovar</AdminAction></div>
        </div>;
      })}

      <h3 className="mt-6 font-semibold">Últimos eventos</h3>
      <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
        {data.events.map((e, i) => <li key={i}><span className="tabular-nums">{when(e.at)}</span>{e.department ? ` · ${departmentLabel(e.department)}` : ''} — {e.note}</li>)}
        {!data.events.length && <li>Nenhum evento ainda.</li>}
      </ul>
    </>}
  </section>;
}
