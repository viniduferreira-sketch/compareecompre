import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useAdminConfirmation } from './AdminAction';
import { COMMENT_REPLY_MAX, type AdminComment } from '@/lib/blog-comments';
import { moderateBlogComment, deleteBlogComment } from '@/lib/blog-comments.functions';
import { adminCommentsQuery } from '@/lib/blog-comments.queries';

const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

function CommentRow({ comment, done }: { comment: AdminComment; done: () => Promise<void> }) {
  const confirm = useAdminConfirmation();
  const moderate = useServerFn(moderateBlogComment), remove = useServerFn(deleteBlogComment);
  const [reply, setReply] = useState(comment.admin_reply ?? '');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = comment.status === 'pending';
  const text = reply.trim();
  async function run(question: string, action: () => Promise<unknown>, success: string) {
    if (!await confirm(question)) return;
    setBusy(true);
    try { await action(); await done(); toast.success(success); setOpen(false); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Não foi possível executar a ação.'); }
    finally { setBusy(false); }
  }
  return <li className="rounded-lg border border-border bg-card p-4">
    <p className="text-xs text-muted-foreground">Artigo: <Link to="/blog/$slug" params={{ slug: comment.post_slug }} hash="comentarios" target="_blank" className="font-semibold text-primary underline">{comment.post_title ?? comment.post_slug}</Link> <span className="break-all">(/blog/{comment.post_slug})</span></p>
    <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm"><strong className="min-w-0 break-words">{comment.author_name}{comment.author_email ? <> · <a className="text-primary underline" href={`mailto:${comment.author_email}`}>{comment.author_email}</a></> : <span className="font-normal text-muted-foreground"> · sem e-mail</span>}</strong><span className="text-muted-foreground">{when(comment.created_at)}</span></div>
    <p className="mt-2 whitespace-pre-wrap break-words text-sm">{comment.content}</p>
    {comment.admin_reply && !open && <div className="mt-3 rounded-md border-l-4 border-primary bg-primary/5 p-3 text-sm"><p className="text-xs font-semibold text-primary">Sua resposta{comment.admin_replied_at ? ` · ${when(comment.admin_replied_at)}` : ''}</p><p className="mt-1 whitespace-pre-wrap break-words">{comment.admin_reply}</p></div>}
    {open && <div className="mt-3 space-y-1.5"><Label htmlFor={`reply-${comment.id}`}>Resposta oficial (aparece abaixo do comentário, com o selo de autor)</Label><Textarea id={`reply-${comment.id}`} rows={4} maxLength={COMMENT_REPLY_MAX} value={reply} onChange={(e) => setReply(e.target.value)} /></div>}
    <div className="mt-3 flex flex-wrap gap-2">
      {pending && !open && <Button size="sm" disabled={busy} onClick={() => run('Aprovar este comentário? Ele aparece no artigo imediatamente.', () => moderate({ data: { id: comment.id, approve: true } }), 'Comentário aprovado.')}>Aprovar</Button>}
      {!open && <Button size="sm" variant="outline" disabled={busy} onClick={() => setOpen(true)}>{comment.admin_reply ? 'Editar resposta' : 'Responder'}</Button>}
      {open && pending && <Button size="sm" disabled={busy || !text} onClick={() => run('Aprovar o comentário e publicar a sua resposta? Os dois aparecem no artigo imediatamente.', () => moderate({ data: { id: comment.id, approve: true, reply: text } }), 'Comentário aprovado e respondido.')}>Aprovar e Responder</Button>}
      {open && <Button size="sm" variant={pending ? 'outline' : 'default'} disabled={busy || (!text && !comment.admin_reply)} onClick={() => run(text ? (pending ? 'Salvar a resposta sem aprovar? Ela só aparece no artigo depois que o comentário for aprovado.' : 'Salvar a resposta? Ela aparece no artigo imediatamente.') : 'Remover a sua resposta deste comentário?', () => moderate({ data: { id: comment.id, reply: text } }), text ? 'Resposta salva.' : 'Resposta removida.')}>{pending ? 'Salvar resposta sem aprovar' : 'Salvar resposta'}</Button>}
      {open && <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setReply(comment.admin_reply ?? ''); setOpen(false); }}>Cancelar</Button>}
      {!open && <Button size="sm" variant="destructive" disabled={busy} onClick={() => run('Excluir este comentário de vez? Ele some do artigo e não dá para recuperar.', () => remove({ data: { id: comment.id } }), 'Comentário excluído.')}>Excluir</Button>}
    </div>
  </li>;
}

export function AdminComments({ status }: { status: 'pending' | 'approved' }) {
  const { data } = useSuspenseQuery(adminCommentsQuery(status));
  const client = useQueryClient();
  const done = async () => { await client.invalidateQueries({ queryKey: ['admin', 'blog-comments'] }); await client.invalidateQueries({ queryKey: ['public-blog', 'comments'] }); };
  const tab = (value: 'pending' | 'approved', label: string, count: number) => <Button asChild size="sm" variant={status === value ? 'default' : 'outline'}><Link to="/admin/comentarios" search={value === 'approved' ? { status: 'aprovados' } : {}} aria-current={status === value ? 'page' : undefined}>{label} ({count})</Link></Button>;
  return <>
    <p className="mb-4 max-w-3xl text-sm text-muted-foreground">Comentários enviados nos artigos do blog. Um comentário só aparece no artigo depois de aprovado; o e-mail de quem comentou aparece apenas aqui. Toda ação pede confirmação e vale imediatamente no site.</p>
    <div className="mb-5 flex flex-wrap gap-2" role="navigation" aria-label="Filtrar por situação">{tab('pending', 'Pendentes', data.pending)}{tab('approved', 'Aprovados', data.approved)}</div>
    {data.comments.length === 0 ? <p className="text-sm">{status === 'pending' ? 'Nenhum comentário aguardando aprovação.' : 'Nenhum comentário aprovado ainda.'}</p> : <ul className="space-y-3">{data.comments.map((c) => <CommentRow key={c.id} comment={c} done={done} />)}</ul>}
    {data.comments.length === 200 && <p className="mt-4 text-xs text-muted-foreground">Mostrando os 200 mais recentes.</p>}
  </>;
}
