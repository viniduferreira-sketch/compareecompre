import { Fragment, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CalendarClock, Check, ExternalLink, Pencil, RefreshCw, Send, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { AdminAction, useAdminConfirmation } from './AdminAction';
import { BUTTON_TEXT, CAPTION_LIMIT, FLAG_LABEL, SOURCE_LABEL, STATUS_LABEL, TELEGRAM_CHANNEL, TELEGRAM_STATUSES, money, percentText, shortLink, visibleLength, type TelegramSource, type TelegramStatus } from '@/lib/telegram-posts';
import { approveAndSchedule, approveAndSendNow, deleteTelegramMessage, editTelegramCaption, generateTelegramDrafts, getTelegramQueue, refreshTelegramSubscribers, saveTelegramSettings, sendTelegramTest, setTelegramPostStatus, setTelegramSwitch } from '@/lib/telegram.functions';

const when = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : '—';
const KEY = ['admin', 'telegram-queue'];
type Queue = Awaited<ReturnType<typeof getTelegramQueue>>;
type Post = Queue['posts'][number];
const errorText = (e: unknown) => e instanceof Error ? e.message : 'Não foi possível concluir.';
/** datetime-local in São Paulo (UTC−3, no daylight saving) → ISO with offset. */
const spIso = (local: string) => `${local}:00-03:00`;
const spLocalNow = (plusMinutes: number) => new Date(Date.now() + plusMinutes * 60_000 - 3 * 3_600_000).toISOString().slice(0, 16);

export function TelegramQueue() {
  const client = useQueryClient();
  const [status, setStatus] = useState<TelegramStatus>('rascunho');
  const [offset, setOffset] = useState(0);
  const queue = useServerFn(getTelegramQueue);
  const { data, isPending, isError, error } = useQuery({ queryKey: [...KEY, status, offset], queryFn: () => queue({ data: { status, offset } }), refetchInterval: 60_000 });
  const refresh = () => client.invalidateQueries({ queryKey: KEY });
  if (isPending) return <p className="py-6 text-muted-foreground">Carregando a fila…</p>;
  if (isError || !data) return <p role="alert" className="py-6 text-destructive">Não foi possível carregar a fila do Telegram. {errorText(error)}</p>;
  return <div className="space-y-8">
    <p className="max-w-3xl text-sm text-muted-foreground">Posts para o canal {TELEGRAM_CHANNEL}. Rascunhos são criados a cada 30 minutos a partir das quedas de preço, das ofertas mais baratas do Mercado Livre, dos descontos informados pelas lojas e dos artigos novos do blog. Cada post leva a foto principal do produto, o texto em formato fixo e o botão “👉 Ver oferta” com um link curto do site; os destaques ✨ são sugeridos por IA só com os dados do produto. Nada vai ao canal sem a sua aprovação, a não ser que o envio automático esteja ligado. Todas as regras são checadas de novo no instante do envio.</p>
    <Connection data={data} refresh={refresh} />
    <Rules data={data} refresh={refresh} />
    <section aria-labelledby="queue-heading">
      <h2 id="queue-heading" className="text-lg font-bold">Fila</h2>
      <div className="mt-3 flex flex-wrap gap-2" role="tablist">{TELEGRAM_STATUSES.map(s => <Button key={s} role="tab" aria-selected={s === status} size="sm" variant={s === status ? 'default' : 'outline'} onClick={() => { setStatus(s); setOffset(0); }}>{STATUS_LABEL[s]} ({data.counts[s].toLocaleString('pt-BR')})</Button>)}</div>
      {data.posts.length === 0 ? <p className="mt-4 rounded-md border border-border p-6 text-sm text-muted-foreground">Nenhum post com este status.</p> :
        <ul className="mt-4 space-y-3">{data.posts.map(p => <PostRow key={p.id} post={p} refresh={refresh} />)}</ul>}
      {data.total > 30 && <div className="mt-4 flex gap-2"><Button variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 30))}>Anteriores</Button><Button variant="outline" disabled={offset + 30 >= data.total} onClick={() => setOffset(offset + 30)}>Próximos</Button></div>}
    </section>
    <section aria-labelledby="log-heading">
      <h2 id="log-heading" className="text-lg font-bold">Registro de envios e erros</h2>
      {data.log.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nada registrado ainda.</p> :
      <div className="mt-3 overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-3 py-2">Quando</th><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Mensagem</th></tr></thead>
        <tbody>{data.log.map(l => <tr key={l.id} className="border-t border-border align-top"><td className="whitespace-nowrap px-3 py-2">{when(l.created_at)}</td><td className={`px-3 py-2 ${l.level === 'error' ? 'font-semibold text-destructive' : ''}`}>{l.level === 'error' ? 'Erro' : l.level === 'warning' ? 'Aviso' : 'Info'}</td><td className="px-3 py-2">{l.message}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}

function Connection({ data, refresh }: { data: Queue; refresh: () => Promise<void> }) {
  const confirm = useAdminConfirmation();
  const test = useServerFn(sendTelegramTest);
  const subs = useServerFn(refreshTelegramSubscribers);
  const toggle = useServerFn(setTelegramSwitch);
  const generate = useServerFn(generateTelegramDrafts);
  const s = data.settings;
  const flip = async (key: 'paused' | 'auto_send', value: boolean) => {
    const message = key === 'paused' ? (value ? 'Pausar todos os envios? Nada vai ao canal até você retomar; aprovados continuam na fila.' : 'Retomar os envios? Posts aprovados e vencidos saem respeitando as regras.')
      : (value ? 'Ligar o envio automático? Rascunhos passam a ir ao canal sem aprovação, sempre respeitando as regras.' : 'Desligar o envio automático? Só posts aprovados por você serão enviados.');
    if (!await confirm(message)) return;
    try { await toggle({ data: { key, value } }); await refresh(); } catch (e) { toast.error(errorText(e)); }
  };
  return <section className="grid gap-4 lg:grid-cols-2" aria-label="Canal e controles">
    <div className="rounded-lg border border-border bg-card p-4">
      <h2 className="font-semibold">Canal {TELEGRAM_CHANNEL}</h2>
      <p className="mt-1 text-sm">{data.tokenConfigured ? 'Robô configurado (o token fica só no servidor).' : <span className="text-destructive">Token do robô não configurado.</span>}</p>
      <p className="mt-1 text-sm">Inscritos: <strong>{s.subscribers?.toLocaleString('pt-BR') ?? '—'}</strong> <span className="text-xs text-muted-foreground">(atualizado {when(s.subscribers_at)}; a cada 6 horas)</span></p>
      <div className="mt-3 flex flex-wrap gap-4">
        <AdminAction writes variant="outline" description="Manda uma mensagem simples de teste ao canal agora." onClick={async () => { const r = await test(); toast.success(`Mensagem de teste enviada (id ${r.messageId}).`); await refresh(); }}><Send className="size-4" />Enviar mensagem de teste</AdminAction>
        <AdminAction writes variant="outline" description="Lê agora no Telegram o número de inscritos do canal e guarda o valor." onClick={async () => { const r = await subs(); toast.success(`${r.subscribers} inscritos.`); await refresh(); }}><RefreshCw className="size-4" />Atualizar inscritos</AdminAction>
      </div>
    </div>
    <div className={`rounded-lg border p-4 ${s.paused ? 'border-destructive/40 bg-destructive/5' : 'border-border bg-card'}`}>
      <h2 className="font-semibold">Envios</h2>
      <label className="mt-3 flex items-center justify-between gap-3 text-sm"><span><strong>Pausar todos os envios</strong><br /><span className="text-xs text-muted-foreground">Inclui agendados e envio automático.</span></span><Switch checked={s.paused} onCheckedChange={v => void flip('paused', v)} aria-label="Pausar todos os envios" /></label>
      <label className="mt-3 flex items-center justify-between gap-3 text-sm"><span><strong>Envio automático</strong><br /><span className="text-xs text-muted-foreground">Desligado: só vai o que você aprovar.</span></span><Switch checked={s.auto_send} onCheckedChange={v => void flip('auto_send', v)} aria-label="Envio automático" /></label>
      <div className="mt-3"><AdminAction writes variant="outline" description="Procura agora novos rascunhos nas quatro fontes (o mesmo que acontece a cada 30 minutos). Não envia nada." onClick={async () => { const r = await generate({ data: {} }); toast.success(draftsToast(r)); await refresh(); }}><RefreshCw className="size-4" />Gerar rascunhos agora</AdminAction></div>
      <div className="mt-3"><AdminAction writes variant="outline" description="Cancela os rascunhos abertos (nada é apagado) e cria de novo, no formato atual. Não envia nada." onClick={async () => { if (!await confirm('Refazer os rascunhos? Os rascunhos abertos são cancelados e recriados no formato atual. Nada vai ao canal.')) return; const r = await generate({ data: { replaceOpenDrafts: true } }); toast.success(draftsToast(r)); await refresh(); }}><RefreshCw className="size-4" />Refazer rascunhos abertos</AdminAction></div>
      <p className="mt-2 text-xs text-muted-foreground">Última geração: {when(s.drafts_generated_at)}</p>
    </div>
  </section>;
}

function Rules({ data, refresh }: { data: Queue; refresh: () => Promise<void> }) {
  const save = useServerFn(saveTelegramSettings);
  const s = data.settings;
  const initial = { min_drop_percent: Number(s.min_drop_percent), ml_min_cheaper_percent: Number(s.ml_min_cheaper_percent), store_discount_min_percent: Number(s.store_discount_min_percent), max_per_day: s.max_per_day, min_interval_minutes: s.min_interval_minutes, window_start_hour: s.window_start_hour, window_end_hour: s.window_end_hour, max_per_store: s.max_per_store, max_per_department: s.max_per_department, repeat_days: s.repeat_days, repeat_min_drop_percent: Number(s.repeat_min_drop_percent) };
  const [form, setForm] = useState(initial);
  const [cancelOnPrice, setCancelOnPrice] = useState(s.cancel_on_price_change);
  const [blocked, setBlocked] = useState(s.blocked_stores.join('\n'));
  const field = (key: keyof typeof initial, label: string, suffix: string) => <label className="text-sm"><span className="block text-xs text-muted-foreground">{label}</span><span className="mt-1 flex items-center gap-1.5"><Input type="number" inputMode="decimal" className="w-24" value={form[key]} onChange={e => setForm({ ...form, [key]: Number(e.target.value) })} />{suffix}</span></label>;
  return <details className="rounded-lg border border-border bg-card p-4">
    <summary className="cursor-pointer font-semibold">Regras (checadas no instante do envio)</summary>
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {field('min_drop_percent', 'Queda mínima para rascunho', '%')}
      {field('ml_min_cheaper_percent', 'Mercado Livre mais barato que a oferta principal', '%')}
      {field('store_discount_min_percent', 'Desconto informado pela loja, mínimo', '%')}
      {field('max_per_day', 'Máximo de posts por dia', 'posts')}
      {field('min_interval_minutes', 'Intervalo mínimo', 'min')}
      {field('window_start_hour', 'Enviar a partir de (São Paulo)', 'h')}
      {field('window_end_hour', 'Enviar até (São Paulo)', 'h')}
      {field('max_per_store', 'Máximo por loja por dia', 'posts')}
      {field('max_per_department', 'Máximo por departamento por dia', 'posts')}
      {field('repeat_days', 'Não repetir o mesmo produto por', 'dias')}
      {field('repeat_min_drop_percent', '…a menos que fique mais barato em', '%')}
    </div>
    <label className="mt-4 flex items-center gap-3 text-sm"><Switch checked={cancelOnPrice} onCheckedChange={setCancelOnPrice} aria-label="Cancelar se o preço subir" />Cancelar e marcar “preço mudou” se o preço subir ou o produto sair do estoque</label>
    <label className="mt-4 block text-sm"><span className="block text-xs text-muted-foreground">Lojas bloqueadas para o Telegram (uma por linha)</span><Textarea className="mt-1 max-w-md" rows={4} value={blocked} onChange={e => setBlocked(e.target.value)} /></label>
    <div className="mt-4"><AdminAction writes description="Salva as regras. Valem para os próximos envios e rascunhos." onClick={async () => {
      await save({ data: { ...form, cancel_on_price_change: cancelOnPrice, blocked_stores: [...new Set(blocked.split('\n').map(b => b.trim()).filter(Boolean))] } }); toast.success('Regras salvas.'); await refresh();
    }}>Salvar regras</AdminAction></div>
  </details>;
}

function PostRow({ post, refresh }: { post: Post; refresh: () => Promise<void> }) {
  const confirm = useAdminConfirmation();
  const sendNow = useServerFn(approveAndSendNow);
  const schedule = useServerFn(approveAndSchedule);
  const edit = useServerFn(editTelegramCaption);
  const setStatus = useServerFn(setTelegramPostStatus);
  const remove = useServerFn(deleteTelegramMessage);
  const [editing, setEditing] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (message: string | null, action: () => Promise<unknown>) => {
    if (message && !await confirm(message)) return;
    setBusy(true);
    try { await action(); await refresh(); } catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  };
  const open = post.status === 'rascunho' || post.status === 'aprovado';
  return <li className="grid gap-4 rounded-lg border border-border bg-card p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_220px]">
    <div className="min-w-0 md:col-span-2">
      <p className="text-xs font-semibold uppercase text-primary">{SOURCE_LABEL[post.source as TelegramSource]}{post.caption_edited ? ' · texto editado' : ''}</p>
      {post.flags.length > 0 && <div className="mt-1 flex flex-wrap gap-1.5">{post.flags.map(f => <span key={f} className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs">{FLAG_LABEL[f] ?? f}</span>)}</div>}
      {editing !== null ? <div className="mt-1"><Textarea rows={12} value={editing} onChange={e => setEditing(e.target.value)} aria-label="Texto do post" className="font-mono text-xs" /><p className="mt-1 text-xs text-muted-foreground">{visibleLength(editing)}/{CAPTION_LIMIT} caracteres visíveis · formato HTML do Telegram: &lt;b&gt;, &lt;i&gt;, &lt;s&gt;, &lt;code&gt;. Vai exatamente como você escrever.</p>
        <div className="mt-2 flex gap-2"><Button size="sm" disabled={busy} onClick={() => run(null, async () => { await edit({ data: { id: post.id, caption: editing } }); setEditing(null); toast.success('Texto salvo.'); })}>Salvar texto</Button><Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Desfazer</Button></div></div>
        : <TelegramPreview post={post} />}
    </div>
    <div className="space-y-1 text-sm">
      <p><span className="text-muted-foreground">Loja:</span> {post.store ?? '—'}</p>
      {post.price !== null && <p><span className="text-muted-foreground">Preço:</span> R$ {money(post.price)}{post.percent !== null ? ` (−${percentText(post.percent)}%)` : ''}</p>}
      <p className="text-xs text-muted-foreground">Criado {when(post.created_at)} · preço visto {when(post.price_seen_at)}</p>
      {post.scheduled_for && post.status === 'aprovado' && <p className="text-xs">Agendado para {when(post.scheduled_for)}</p>}
      {post.status_reason && <p className={`text-xs ${post.status === 'falhou' ? 'text-destructive' : 'text-muted-foreground'}`}>{post.status_reason}</p>}
      <a href={post.page_path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">Ver página <ExternalLink className="size-3" /></a>
      {post.status === 'enviado' && <div className="mt-2 space-y-1 border-t border-border pt-2 text-xs">
        <p>Enviado {when(post.sent_at)} · mensagem {post.message_id}{post.deleted_at ? ` · apagado ${when(post.deleted_at)}` : ''}</p>
        <p>Cliques no botão: <strong>{post.linkClicks}</strong> · visitas pela página: <strong>{post.visits}</strong> · cliques de saída para a loja: <strong>{post.clicks}</strong></p>
        {post.short_code && <p className="break-all text-muted-foreground">Link curto: {shortLink(post.short_code)}</p>}
        {!post.deleted_at && post.message_id && <a href={`https://t.me/${TELEGRAM_CHANNEL.slice(1)}/${post.message_id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">Abrir no canal <ExternalLink className="size-3" /></a>}
      </div>}
      <div className="flex flex-wrap gap-2 pt-2">
        {open && <Button size="sm" disabled={busy} onClick={() => run('Aprovar e enviar este post agora? As regras são checadas antes; se alguma não permitir, ele fica aprovado aguardando ou é cancelado.', async () => {
          const r = await sendNow({ data: { id: post.id } });
          if (r.status === 'enviado') toast.success(`Enviado ao canal (mensagem ${r.messageId}).`); else if (r.status === 'aguardando') toast.message(`Aprovado, aguardando: ${r.reason}`); else toast.error(`${r.status === 'cancelado' ? 'Cancelado' : 'Falhou'}: ${r.reason}`);
        })}><Send className="size-4" />{post.status === 'aprovado' ? 'Enviar agora' : 'Aprovar e enviar agora'}</Button>}
        {open && (scheduling === null ? <Button size="sm" variant="outline" disabled={busy} onClick={() => setScheduling(spLocalNow(60))}><CalendarClock className="size-4" />{post.status === 'aprovado' ? 'Reagendar' : 'Aprovar e agendar'}</Button>
          : <div className="flex w-full flex-wrap items-center gap-2"><Input type="datetime-local" className="w-auto" value={scheduling} onChange={e => setScheduling(e.target.value)} aria-label="Horário de envio (São Paulo)" />
            <Button size="sm" disabled={busy || !scheduling} onClick={() => run(null, async () => { await schedule({ data: { id: post.id, at: spIso(scheduling) } }); setScheduling(null); toast.success('Agendado.'); })}><Check className="size-4" />Agendar</Button><Button size="sm" variant="ghost" onClick={() => setScheduling(null)}>Fechar</Button></div>)}
        {open && editing === null && <Button size="sm" variant="outline" onClick={() => setEditing(post.caption)}><Pencil className="size-4" />Editar texto</Button>}
        {post.status === 'rascunho' && <Button size="sm" variant="ghost" disabled={busy} onClick={() => run('Rejeitar este rascunho? Ele não será enviado.', () => setStatus({ data: { id: post.id, status: 'rejeitado' } }))}><X className="size-4" />Rejeitar</Button>}
        {post.status === 'aprovado' && <Button size="sm" variant="ghost" disabled={busy} onClick={() => run('Cancelar este post aprovado? Ele não será enviado.', () => setStatus({ data: { id: post.id, status: 'cancelado' } }))}><X className="size-4" />Cancelar</Button>}
        {post.status === 'enviado' && !post.deleted_at && <Button size="sm" variant="outline" disabled={busy} onClick={() => run('Apagar este post do canal do Telegram? Isso não pode ser desfeito.', async () => { await remove({ data: { id: post.id } }); toast.success('Post apagado do canal.'); })}><Trash2 className="size-4" />Apagar post</Button>}
      </div>
    </div>
  </li>;
}

function draftsToast(r: Record<TelegramSource, number>) {
  return `Novos rascunhos: ${r.quedas} de quedas, ${r.mercadolivre} do Mercado Livre, ${r.desconto_loja} de desconto da loja, ${r.blog} do blog.`;
}

const ENTITIES: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"' };
const decode = (text: string) => text.replace(/&(lt|gt|amp|quot);/g, m => ENTITIES[m] ?? m);
/** Renders only the Telegram HTML tags our captions use; everything else stays plain text. */
function TelegramHtml({ html }: { html: string }) {
  const root: { tag: string; children: ReactNode[] } = { tag: 'root', children: [] };
  const stack = [root];
  const re = /<(\/?)(b|i|s|u|code|a)(?:\s+href="([^"]*)")?\s*>/g;
  let last = 0, key = 0, m: RegExpExecArray | null;
  const push = (node: ReactNode) => stack[stack.length - 1]!.children.push(node);
  while ((m = re.exec(html))) {
    if (m.index > last) push(<Fragment key={key++}>{decode(html.slice(last, m.index))}</Fragment>);
    last = re.lastIndex;
    if (!m[1]) { stack.push({ tag: m[3] ? `a:${m[3]}` : m[2]!, children: [] }); continue; }
    if (stack.length < 2 || !stack[stack.length - 1]!.tag.startsWith(m[2]!)) { push(<Fragment key={key++}>{m[0]}</Fragment>); continue; }
    const node = stack.pop()!;
    const k = key++;
    push(node.tag === 'b' ? <strong key={k}>{node.children}</strong> : node.tag === 'i' ? <em key={k}>{node.children}</em> : node.tag === 's' ? <s key={k}>{node.children}</s> : node.tag === 'u' ? <u key={k}>{node.children}</u>
      : node.tag === 'code' ? <code key={k} className="rounded bg-muted px-1 font-mono">{node.children}</code> : <a key={k} href={node.tag.slice(2)} className="text-primary underline" target="_blank" rel="noreferrer">{node.children}</a>);
  }
  if (last < html.length) push(<Fragment key={key++}>{decode(html.slice(last))}</Fragment>);
  while (stack.length > 1) { const node = stack.pop()!; push(<Fragment key={key++}>{node.children}</Fragment>); }
  return <>{root.children}</>;
}

/** How the post looks in the channel: photo, caption and the inline button. */
function TelegramPreview({ post }: { post: Post }) {
  const button = BUTTON_TEXT[post.source as TelegramSource];
  return <div className="mt-2 max-w-md overflow-hidden rounded-xl border border-border bg-card shadow-sm" aria-label="Prévia do post no Telegram">
    {post.image_url ? <img src={post.image_url} alt="" className="h-auto max-h-[28rem] w-full bg-card object-contain" loading="lazy" /> : null}
    <div className="whitespace-pre-wrap break-words px-3 py-2 text-sm leading-relaxed"><TelegramHtml html={post.caption} /></div>
    <div className="border-t border-border px-3 py-2 text-center text-sm font-semibold text-primary">{button}</div>
    <p className="border-t border-border px-3 py-1.5 text-xs text-muted-foreground">Botão abre {post.short_code ? shortLink(post.short_code) : 'o link curto do post'} · prévia de link desativada</p>
  </div>;
}
