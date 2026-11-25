import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CalendarClock, Pencil, Send, X, Upload, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useAdminConfirmation } from './AdminAction';
import { uploadBlogImage } from '@/lib/blog-image';
import { FACEBOOK_STATUS, facebookPostSchema, resolveFacebookImage, type FacebookPostInput } from '@/lib/facebook-posts';
import { cancelFacebookPost, getFacebookPosts, saveFacebookPost } from '@/lib/facebook.functions';

const when = (iso: string | null) => iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—';
const local = (iso: string) => new Date(Date.parse(iso) - 3 * 3600000).toISOString().slice(0, 16);
const blank = () => ({ text: '', image_url: '', link_url: '', scheduled_at: local(new Date(Date.now() + 3600000).toISOString()), publish_now: false });
type Row = Awaited<ReturnType<typeof getFacebookPosts>>['queue'][number];

export function FacebookQueue() {
  const load = useServerFn(getFacebookPosts), save = useServerFn(saveFacebookPost), cancel = useServerFn(cancelFacebookPost);
  const confirm = useAdminConfirmation();
  const [page, setPage] = useState(0), [historyPage, setHistoryPage] = useState(0);
  const query = useQuery({ queryKey: ['admin', 'facebook', page, historyPage], queryFn: () => load({ data: { page, historyPage } }), refetchInterval: 60000 });
  const [form, setForm] = useState(blank), [id, setId] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [uploadedImage, setUploadedImage] = useState('');
  const image = resolveFacebookImage(uploadedImage, form.image_url);
  const fail = (error: unknown) => toast.error(error instanceof Error ? error.message : 'Não foi possível concluir.');
  const edit = (post: Row) => { setId(post.id); setUploadedImage(''); setForm({ text: post.text, image_url: post.image_url ?? '', link_url: post.link_url ?? '', scheduled_at: local(post.scheduled_at), publish_now: false }); document.getElementById('facebook-editor')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const candidate: FacebookPostInput = { ...form, image_url: image, ...(id ? { id } : {}), scheduled_at: form.publish_now ? null : `${form.scheduled_at}:00-03:00` };
    const parsed = facebookPostSchema.safeParse(candidate);
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? 'Confira os campos.'); return; }
    if (!await confirm(form.publish_now ? 'Publicar este post agora na Página do Facebook?' : id ? 'Salvar as alterações deste post agendado?' : 'Agendar este post na Página do Facebook para o horário escolhido?')) return;
    setBusy(true);
    try {
      const result = await save({ data: parsed.data });
      if (result.status === 'falhou') toast.error('O envio falhou. Consulte o motivo no registro abaixo.');
      else toast.success(result.status === 'publicado' ? 'Post publicado no Facebook.' : 'Post agendado.');
      setId(null); setForm(blank()); setUploadedImage(''); await query.refetch();
    } catch (error) { fail(error); } finally { setBusy(false); }
  };
  if (query.isPending) return <p className="py-6 text-muted-foreground">Carregando os posts do Facebook…</p>;
  if (query.error || !query.data) return <div role="alert" className="space-y-3 text-destructive"><p>{query.error?.message ?? 'Não foi possível carregar.'}</p><Button variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button></div>;
  const data = query.data;
  return <div className="space-y-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><p className={`text-sm ${data.configured ? 'text-muted-foreground' : 'text-destructive'}`}>{data.configured ? 'Credenciais do Facebook configuradas.' : 'Configuração pendente: FACEBOOK_PAGE_ID e FACEBOOK_PAGE_ACCESS_TOKEN. Os posts ficam na fila até configurar.'}</p><Button variant="outline" size="sm" onClick={() => void query.refetch()}><RefreshCw className="size-4" />Atualizar</Button></div>
    <form id="facebook-editor" onSubmit={submit} className="space-y-4 border-y border-border py-5">
      <h2 className="text-lg font-bold">{id ? 'Editar post agendado' : 'Criar post'}</h2>
      <div className="space-y-2"><Label htmlFor="facebook-text">Texto do post *</Label><Textarea id="facebook-text" rows={7} required maxLength={63206} value={form.text} disabled={busy} onChange={e => setForm({ ...form, text: e.target.value })} /></div>
      <div className="grid gap-4 md:grid-cols-2"><div className="min-w-0 space-y-2"><Label htmlFor="facebook-image"><Upload className="mr-1 inline size-4" />Imagem (opcional)</Label><Input id="facebook-image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy} onChange={async e => { const input = e.currentTarget; const file = input.files?.[0]; if (!file) return; setBusy(true); try { setUploadedImage(await uploadBlogImage(file)); } catch (error) { fail(error); } finally { setBusy(false); input.value = ''; } }} /></div>
      <div className="min-w-0 space-y-2"><Label htmlFor="facebook-image-url">Link da imagem (URL)</Label><Input id="facebook-image-url" type="text" inputMode="url" placeholder="https://..." maxLength={2048} value={form.image_url} disabled={busy} onChange={e => setForm({ ...form, image_url: e.target.value })} /></div></div>
      {image && <div className="flex items-start gap-3"><img src={image} alt="Imagem do post" className="h-32 w-48 max-w-full rounded-md border border-border object-contain" /><Button variant="ghost" size="icon" type="button" title="Remover imagem" disabled={busy} onClick={() => { if (uploadedImage) setUploadedImage(''); else setForm({ ...form, image_url: '' }); }}><X className="size-4" /></Button></div>}
      <div className="space-y-2"><Label htmlFor="facebook-link">Link (opcional)</Label><Input id="facebook-link" type="url" placeholder="https://compareecompre.com/..." value={form.link_url} disabled={busy} onChange={e => setForm({ ...form, link_url: e.target.value })} /></div>
      <label className="flex items-center gap-3 text-sm"><Switch aria-label="Publicar agora" disabled={busy || !data.configured} checked={form.publish_now} onCheckedChange={v => setForm({ ...form, publish_now: v })} />Publicar agora</label>
      {!form.publish_now && <div className="max-w-sm space-y-2"><Label htmlFor="facebook-date">Data e hora (São Paulo)</Label><Input id="facebook-date" type="datetime-local" required value={form.scheduled_at} disabled={busy} onChange={e => setForm({ ...form, scheduled_at: e.target.value })} /></div>}
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{form.publish_now ? <Send className="size-4" /> : <CalendarClock className="size-4" />}{busy ? 'Salvando…' : form.publish_now ? 'Publicar agora' : id ? 'Salvar alterações' : 'Agendar post'}</Button>{id && <Button type="button" variant="outline" disabled={busy} onClick={() => { setId(null); setForm(blank()); setUploadedImage(''); }}>Sair da edição</Button>}</div>
    </form>
    <section aria-labelledby="facebook-scheduled"><h2 id="facebook-scheduled" className="text-lg font-bold">Posts agendados ({data.total})</h2>
      {!data.queue.length ? <p className="mt-3 text-sm text-muted-foreground">Nenhum post agendado.</p> : <ul className="mt-3 space-y-3">{data.queue.map(post => <li key={post.id} className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-border bg-card p-4"><div className="min-w-0 flex-1"><p className="text-xs text-muted-foreground">{when(post.scheduled_at)} · {FACEBOOK_STATUS[post.status as keyof typeof FACEBOOK_STATUS]}</p><p className="mt-2 whitespace-pre-wrap break-words text-sm">{post.text}</p>{post.link_url && <p className="mt-2 break-all text-xs text-muted-foreground">{post.link_url}</p>}</div><div className="flex gap-2"><Button size="sm" variant="outline" disabled={busy || post.status !== 'agendado' || Date.parse(post.scheduled_at) <= Date.now()} onClick={() => edit(post)}><Pencil className="size-4" />Editar</Button><Button size="sm" variant="outline" disabled={busy || post.status !== 'agendado'} onClick={async () => { if (!await confirm('Cancelar este post? Ele não será publicado no Facebook.')) return; setBusy(true); try { await cancel({ data: { id: post.id } }); if (id === post.id) { setId(null); setForm(blank()); setUploadedImage(''); } await query.refetch(); } catch (error) { fail(error); } finally { setBusy(false); } }}><X className="size-4" />Cancelar</Button></div></li>)}</ul>}
      <Pagination page={page} total={data.total} change={setPage} />
    </section>
    <section aria-labelledby="facebook-log"><h2 id="facebook-log" className="text-lg font-bold">Registro de envios e erros</h2>{!data.history.length ? <p className="mt-3 text-sm text-muted-foreground">Nada registrado ainda.</p> : <div className="mt-3 overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-3 py-2">Quando (São Paulo)</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Post</th><th className="px-3 py-2">Mensagem</th></tr></thead><tbody>{data.history.map(post => <tr key={post.id} className="border-t border-border align-top"><td className="whitespace-nowrap px-3 py-2">{when(post.published_at ?? post.updated_at)}</td><td className={`px-3 py-2 ${post.status === 'falhou' ? 'font-semibold text-destructive' : ''}`}>{FACEBOOK_STATUS[post.status as keyof typeof FACEBOOK_STATUS]}</td><td className="max-w-xs break-words px-3 py-2">{post.text}</td><td className="max-w-lg break-words px-3 py-2">{post.error_message ?? (post.status === 'publicado' ? `Publicado · ${post.facebook_post_id ?? ''}` : 'Cancelado no admin.')}</td></tr>)}</tbody></table></div>}<Pagination page={historyPage} total={data.historyTotal} change={setHistoryPage} /></section>
  </div>;
}
function Pagination({ page, total, change }: { page: number; total: number; change: (page: number) => void }) { return total > 30 ? <div className="mt-3 flex gap-2"><Button variant="outline" disabled={page === 0} onClick={() => change(page - 1)}>Anteriores</Button><Button variant="outline" disabled={(page + 1) * 30 >= total} onClick={() => change(page + 1)}>Próximos</Button></div> : null; }