import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Facebook, Plus, RefreshCw, Save, X, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAdminConfirmation } from './AdminAction';
import { CHATBOT_DEFAULTS, LEAD_LABELS, chatbotConfigSchema, type ChatbotConfig } from '@/lib/facebook-chatbot';
import { getChatbotAccounts, getChatbotLeads, saveChatbotConfig, setChatbotPageActive, setChatbotResponses, startChatbotOAuth } from '@/lib/facebook-chatbot.functions';

type Accounts = Awaited<ReturnType<typeof getChatbotAccounts>>;
const when = (value: string | null) => value ? new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';
const fail = (error: unknown) => toast.error(error instanceof Error ? error.message : 'Não foi possível concluir.');

export function ChatbotLeads() {
  const load = useServerFn(getChatbotAccounts), connect = useServerFn(startChatbotOAuth), activate = useServerFn(setChatbotPageActive), enable = useServerFn(setChatbotResponses);
  const query = useQuery({ queryKey: ['admin', 'chatbot', 'accounts'], queryFn: () => load() });
  const [busy, setBusy] = useState(false);
  const confirm = useAdminConfirmation();
  if (query.isPending) return <p className="py-6 text-muted-foreground">Carregando contas conectadas…</p>;
  if (query.error || !query.data) return <div role="alert" className="space-y-3"><p className="text-destructive">{query.error?.message ?? 'Não foi possível carregar.'}</p><Button variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button></div>;
  const data = query.data;
  const toggle = async (pageId: string, value: boolean, responses: boolean) => {
    if (!await confirm(responses
      ? value ? 'Autorizar respostas reais nesta página para seu teste manual? Comentários novos poderão receber o pedido de consentimento no Messenger.' : 'Bloquear as respostas automáticas desta página?'
      : value ? 'Ativar esta página e inscrever os eventos de comentários e mensagens na Meta? Nenhuma resposta será enviada enquanto a autorização de teste estiver desligada.' : 'Desativar esta página e bloquear todas as respostas?')) return;
    setBusy(true);
    try { if (responses) await enable({ data: { page_id: pageId, enabled: value } }); else await activate({ data: { page_id: pageId, ativo: value } }); await query.refetch(); } catch (error) { fail(error); } finally { setBusy(false); }
  };
  return <div className="min-w-0 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Chatbot &amp; Leads</h2><p className="mt-1 text-sm text-muted-foreground"><ShieldCheck className="mr-1 inline size-4" />Somente Facebook nesta fase. Respostas bloqueadas até autorização para teste.</p></div><Button variant="outline" size="sm" onClick={() => void query.refetch()}><RefreshCw />Atualizar</Button></div>
    <Tabs defaultValue="accounts" className="min-w-0"><TabsList className="h-auto flex-wrap"><TabsTrigger value="accounts">Contas conectadas</TabsTrigger><TabsTrigger value="leads">Leads</TabsTrigger></TabsList>
      <TabsContent value="accounts" className="space-y-5">
        <div className="border-y border-border py-4"><Button disabled={busy || !data.configured} onClick={async () => { if (!await confirm('Conectar seu perfil do Facebook para listar as páginas administradas? As páginas novas ficam inativas e sem respostas.')) return; setBusy(true); try { const result = await connect(); window.location.assign(result.url); } catch (error) { fail(error); setBusy(false); } }}><Facebook />Conectar com Facebook</Button><p className="mt-2 text-xs text-muted-foreground">{data.configured ? 'Credenciais configuradas. A conexão usa o endereço de retorno cadastrado em compareecompre.com.' : 'Configuração pendente: FACEBOOK_APP_SECRET.'}</p><p className="mt-1 text-xs text-muted-foreground">Nenhum envio manual ou disparo de marketing está disponível nesta fase.</p></div>
        {!data.pages.length ? <p className="py-6 text-sm text-muted-foreground">Nenhuma página conectada.</p> : data.pages.map(page => <section key={page.id} className="border-b border-border py-5">
          <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex min-w-0 items-center gap-3">{page.page_picture_url ? <img src={page.page_picture_url} alt="" className="size-12 shrink-0 rounded-md object-cover" referrerPolicy="no-referrer" /> : <Facebook className="size-10 shrink-0 text-muted-foreground" />}<div className="min-w-0"><h3 className="break-words font-semibold">{page.page_name}</h3><p className="break-all text-xs text-muted-foreground">Página {page.page_id} · {when(page.connected_at)}</p></div></div><label className="flex items-center gap-2 text-sm"><Switch aria-label={`Ativo: ${page.page_name}`} checked={page.ativo} disabled={busy} onCheckedChange={value => void toggle(page.page_id, value, false)} />Ativo</label></div>
          {page.last_error && <p role="alert" className="mt-3 break-words text-sm text-destructive">{page.last_error}</p>}
          {page.ativo && <><div className="my-4 flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-sm"><Switch aria-label={`Autorizar respostas: ${page.page_name}`} checked={page.responses_enabled} disabled={busy} onCheckedChange={value => void toggle(page.page_id, value, true)} />Autorizar respostas para teste manual</label><Badge variant={page.responses_enabled ? 'default' : 'secondary'}>{page.responses_enabled ? 'Respostas autorizadas' : 'Nenhum envio automático'}</Badge></div><PageConfig pageId={page.page_id} initial={data.configs.find(config => config.page_id === page.page_id) ?? { ...CHATBOT_DEFAULTS, page_id: page.page_id }} refreshed={() => void query.refetch()} /></>}
        </section>)}
      </TabsContent>
      <TabsContent value="leads"><LeadTable accounts={data} /></TabsContent>
    </Tabs>
  </div>;
}

function Tags({ label, value, change }: { label: string; value: string[]; change: (next: string[]) => void }) {
  const [entry, setEntry] = useState('');
  const add = () => { const next = entry.split(',').map(v => v.trim()).filter(Boolean); if (next.length) change(Array.from(new Set([...value, ...next])).slice(0, 50)); setEntry(''); };
  return <div className="space-y-2"><Label>{label}</Label><div className="flex flex-wrap gap-2">{value.map(word => <span key={word} className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-muted px-2 text-xs"><span className="break-words">{word}</span><Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label={`Remover ${word} de ${label}`} onClick={() => change(value.filter(v => v !== word))}><X className="size-3" /></Button></span>)}</div><div className="flex gap-2"><Input aria-label={`Adicionar: ${label}`} maxLength={80} value={entry} onChange={event => setEntry(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); add(); } }} /><Button type="button" variant="outline" size="icon" aria-label={`Adicionar palavra em ${label}`} onClick={add}><Plus /></Button></div></div>;
}
function PageConfig({ pageId, initial, refreshed }: { pageId: string; initial: ChatbotConfig; refreshed: () => void }) {
  const [form, setForm] = useState<ChatbotConfig>(() => ({ page_id: pageId, palavras_gatilho: initial.palavras_gatilho, mensagem_privada: initial.mensagem_privada, mensagem_confirmacao: initial.mensagem_confirmacao, palavras_confirmacao: initial.palavras_confirmacao, palavras_recusa: initial.palavras_recusa }));
  const [busy, setBusy] = useState(false);
  const save = useServerFn(saveChatbotConfig), confirm = useAdminConfirmation();
  return <form className="space-y-4" onSubmit={async event => { event.preventDefault(); const parsed = chatbotConfigSchema.safeParse(form); if (!parsed.success) { toast.error('Preencha as mensagens e ao menos uma palavra em cada lista.'); return; } if (!await confirm('Salvar as palavras e mensagens de consentimento desta página?')) return; setBusy(true); try { await save({ data: parsed.data }); toast.success('Configuração salva.'); refreshed(); } catch (error) { fail(error); } finally { setBusy(false); } }}>
    <Tags label="Palavras-chave de gatilho" value={form.palavras_gatilho} change={value => setForm({ ...form, palavras_gatilho: value })} />
    <div className="space-y-2"><Label htmlFor={`private-${pageId}`}>Mensagem de resposta privada</Label><Textarea id={`private-${pageId}`} rows={4} required maxLength={2000} value={form.mensagem_privada} onChange={event => setForm({ ...form, mensagem_privada: event.target.value })} /></div>
    <div className="space-y-2"><Label htmlFor={`confirmed-${pageId}`}>Mensagem de confirmação</Label><Textarea id={`confirmed-${pageId}`} rows={3} required maxLength={2000} value={form.mensagem_confirmacao} onChange={event => setForm({ ...form, mensagem_confirmacao: event.target.value })} /></div>
    <div className="grid gap-4 lg:grid-cols-2"><Tags label="Palavras de confirmação" value={form.palavras_confirmacao} change={value => setForm({ ...form, palavras_confirmacao: value })} /><Tags label="Palavras de recusa" value={form.palavras_recusa} change={value => setForm({ ...form, palavras_recusa: value })} /></div>
    <Button type="submit" disabled={busy}><Save />{busy ? 'Salvando…' : 'Salvar configuração'}</Button>
  </form>;
}
function LeadTable({ accounts }: { accounts: Accounts }) {
  const [pageId, setPageId] = useState(''), [status, setStatus] = useState(''), [page, setPage] = useState(0);
  const load = useServerFn(getChatbotLeads);
  const query = useQuery({ queryKey: ['admin', 'chatbot', 'leads', pageId, status, page], queryFn: () => load({ data: { page_id: pageId, status, page } }) });
  const name = (id: string) => accounts.pages.find(row => row.page_id === id)?.page_name ?? id;
  return <section className="min-w-0 space-y-4"><h3 className="text-lg font-semibold">Leads</h3><div className="flex flex-wrap items-end gap-3">
    <div className="grid w-56 min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-1 text-sm"><Label>Página</Label><Select value={pageId || 'all'} onValueChange={value => { setPageId(value === 'all' ? '' : value); setPage(0); }}><SelectTrigger className="min-w-0 [&>span]:min-w-0 [&>span]:flex-1 [&>span]:truncate [&>span]:text-left [&>svg]:shrink-0" aria-label="Filtrar por página"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas as páginas</SelectItem>{accounts.pages.map(row => <SelectItem key={row.page_id} value={row.page_id}>{row.page_name}</SelectItem>)}</SelectContent></Select></div>
    <div className="grid w-48 min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-1 text-sm"><Label>Status</Label><Select value={status || 'all'} onValueChange={value => { setStatus(value === 'all' ? '' : value); setPage(0); }}><SelectTrigger aria-label="Filtrar por status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos os status</SelectItem>{Object.entries(LEAD_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div><Button variant="outline" onClick={() => void query.refetch()}><RefreshCw />Atualizar</Button></div>
    {query.isPending ? <p className="text-sm text-muted-foreground">Carregando leads…</p> : query.error ? <p role="alert" className="text-destructive">{query.error.message}</p> : !query.data?.leads.length ? <p className="py-5 text-sm text-muted-foreground">Nenhum lead encontrado.</p> : <><p className="text-xs text-muted-foreground">{query.data.total} leads · somente visualização</p><div className="max-w-full overflow-x-auto rounded-md border border-border"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{['Nome', 'Página', 'Comentário original', 'Status', 'Data do comentário', 'Confirmação'].map(label => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead><tbody>{query.data.leads.map(lead => <tr key={lead.id} className="border-t border-border align-top"><td className="max-w-40 break-words px-3 py-3">{lead.nome ?? 'Nome não informado'}</td><td className="max-w-40 break-words px-3 py-3">{name(lead.page_id)}</td><td className="max-w-xs whitespace-pre-wrap break-words px-3 py-3">{lead.comentario_original}{lead.error_message && <p className="mt-2 text-xs text-destructive">{lead.error_message}</p>}</td><td className="px-3 py-3"><Badge className={lead.status === 'confirmado' ? 'border-deal-soft bg-deal-soft text-deal-strong' : lead.status === 'recusado' ? 'border-destructive bg-destructive/10 text-destructive' : 'border-seal-soft bg-seal-soft text-seal-foreground'}>{LEAD_LABELS[lead.status as keyof typeof LEAD_LABELS]}</Badge></td><td className="whitespace-nowrap px-3 py-3">{when(lead.created_at)}</td><td className="whitespace-nowrap px-3 py-3">{when(lead.confirmed_at)}</td></tr>)}</tbody></table></div><div className="flex items-center gap-3"><Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Anteriores</Button><span className="text-xs text-muted-foreground">Página {page + 1}</span><Button variant="outline" disabled={(page + 1) * 30 >= query.data.total} onClick={() => setPage(page + 1)}>Próximos</Button></div></>}
    <div className="border-t border-border pt-5"><h3 className="font-semibold">Mensagens recebidas</h3>{!query.data?.messages.length ? <p className="mt-2 text-sm text-muted-foreground">Nenhuma mensagem recebida.</p> : <ul className="mt-3 divide-y divide-border">{query.data.messages.map(message => <li key={message.id} className="py-3"><p className="text-xs text-muted-foreground">{name(message.page_id)} · {when(message.received_at)} · {message.lead_id ? 'Lead identificado' : 'Sem lead associado'}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm">{message.text}</p></li>)}</ul>}</div>
  </section>;
}