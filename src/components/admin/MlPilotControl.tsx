import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Power } from 'lucide-react';
import { AdminAction } from './AdminAction';
import { getPilotStatus, setPilotEnabled } from '@/lib/ml-pilot.functions';

const when = (iso: string | null) => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : '—';

/** Switch and summary for the Mercado Livre EAN offer pilot (all switched-on departments). */
export function MlPilotControl() {
  const client = useQueryClient();
  const status = useServerFn(getPilotStatus);
  const toggle = useServerFn(setPilotEnabled);
  const { data, isPending, isError } = useQuery({ queryKey: ['admin', 'ml-pilot'], queryFn: () => status(), refetchInterval: 60_000 });
  return <section className="mt-10 border-t border-border pt-7" aria-labelledby="ml-pilot-heading">
    <h2 id="ml-pilot-heading" className="text-xl font-bold">Piloto: ofertas do Mercado Livre por EAN</h2>
    <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Produtos dos departamentos ligados (veja a expansão abaixo) com EAN encontrado no catálogo do Mercado Livre. Mostra até 3 ofertas novas de vendedores com reputação verde na página do produto. Atualiza a cada 6 horas; ofertas sem verificação há mais de 24 horas somem.</p>
    {isPending ? <p className="py-4 text-muted-foreground">Carregando…</p> : isError || !data ? <p role="alert" className="py-4 text-destructive">Não foi possível consultar o piloto.</p> : <>
      <dl className="my-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Situação', data.enabled ? 'Ligado' : 'Desligado'], ['Produtos no escopo', data.active], ['Com catálogo no ML', data.matched], ['Sem correspondência', data.noMatch],
          ['Sem anúncios ativos ou aguardando', data.pending], ['Ofertas válidas (24 h)', data.offers], ['Chamadas nas últimas 6 h', data.calls6h], ['Respostas 429 (6 h)', data.rateLimited6h]].map(([label, value]) =>
          <div key={String(label)} className="border-l-2 border-primary pl-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="text-lg font-bold tabular-nums">{typeof value === 'number' ? value.toLocaleString('pt-BR') : value}</dd></div>)}
      </dl>
      <p className="mb-4 text-xs text-muted-foreground">Lista de produtos atualizada em {when(data.rosterAt)} · última rodada {when(data.lastRunAt)}{data.backoffUntil && Date.parse(data.backoffUntil) > Date.now() ? ` · pausado até ${when(data.backoffUntil)} por excesso de chamadas` : ''}</p>
      <AdminAction writes variant={data.enabled ? 'destructive' : 'default'}
        description={data.enabled ? 'Desliga o piloto inteiro: as consultas ao Mercado Livre param e o bloco “Compare as ofertas” some das páginas na hora. Nada é apagado; dá para religar depois.' : 'Religa o piloto: as consultas voltam na próxima rodada (1 minuto) e as ofertas verificadas nas últimas 24 horas voltam a aparecer.'}
        onClick={async () => { await toggle({ data: { enabled: !data.enabled } }); await client.invalidateQueries({ queryKey: ['admin', 'ml-pilot'] }); }}>
        <Power className="size-4" />{data.enabled ? 'Desligar piloto' : 'Ligar piloto'}
      </AdminAction>
    </>}
  </section>;
}
