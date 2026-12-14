import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { BadgeCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { commentSchema, commentDate, COMMENT_AUTHOR_BADGE, COMMENT_MAX, COMMENT_NAME_MAX, COMMENT_SENT_MESSAGE } from '@/lib/blog-comments';
import { submitBlogComment } from '@/lib/blog-comments.functions';
import { blogCommentsQuery } from '@/lib/blog-comments.queries';

const empty = { name: '', email: '', content: '', website: '' };

/** Approved comments plus the form; new comments wait for the administrator's approval. */
export function BlogComments({ slug }: { slug: string }) {
  const { data: comments = [] } = useQuery(blogCommentsQuery(slug));
  const client = useQueryClient();
  const send = useServerFn(submitBlogComment);
  const [form, setForm] = useState(empty);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = commentSchema.safeParse({ slug, ...form });
    if (!parsed.success) { setStatus({ ok: false, text: parsed.error.issues[0]?.message ?? 'Confira os campos.' }); return; }
    setSending(true); setStatus(null);
    try {
      await send({ data: parsed.data });
      setForm(empty); setStatus({ ok: true, text: COMMENT_SENT_MESSAGE });
      void client.invalidateQueries({ queryKey: blogCommentsQuery(slug).queryKey });
    } catch (err) { setStatus({ ok: false, text: err instanceof Error ? err.message : 'Não foi possível enviar.' }); }
    finally { setSending(false); }
  }
  return <section id="comentarios" aria-labelledby="comentarios-titulo" className="mt-12 max-w-[720px]">
    <h2 id="comentarios-titulo" className="text-2xl font-bold">Comentários{comments.length > 0 && <span className="ml-2 text-base font-semibold text-muted-foreground">({comments.length})</span>}</h2>
    {comments.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Ainda não há comentários neste artigo. Seja a primeira pessoa a comentar.</p> : <ol className="mt-6 space-y-5">{comments.map((c) => <li key={c.id} className="rounded-lg border border-border bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><strong className="min-w-0 break-words text-sm">{c.author_name}</strong><time dateTime={c.created_at} className="text-xs text-muted-foreground">{commentDate(c.created_at)}</time></div>
      <p className="mt-3 whitespace-pre-line break-words text-sm leading-7">{c.content}</p>
      {c.admin_reply && <div className="mt-4 rounded-md border-l-4 border-primary bg-primary/5 p-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground"><BadgeCheck className="size-3.5" aria-hidden="true" />{COMMENT_AUTHOR_BADGE}</span>
        <p className="mt-3 whitespace-pre-line break-words text-sm leading-7">{c.admin_reply}</p>
      </div>}
    </li>)}</ol>}
    <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4 rounded-lg border border-border bg-card p-5">
      <h3 className="text-lg font-bold">Deixe seu comentário</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="comment-name">Nome</Label><Input id="comment-name" value={form.name} onChange={set('name')} maxLength={COMMENT_NAME_MAX} required autoComplete="name" /></div>
        <div className="space-y-1.5"><Label htmlFor="comment-email">E-mail (opcional)</Label><Input id="comment-email" type="email" value={form.email} onChange={set('email')} maxLength={255} autoComplete="email" aria-describedby="comment-email-note" /><p id="comment-email-note" className="text-xs text-muted-foreground">Seu e-mail não será publicado.</p></div>
      </div>
      <div className="space-y-1.5"><Label htmlFor="comment-content">Comentário</Label><Textarea id="comment-content" rows={5} value={form.content} onChange={set('content')} maxLength={COMMENT_MAX} required /></div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={set('website')} />
      <Button type="submit" disabled={sending}>{sending ? 'Enviando…' : 'Enviar comentário'}</Button>
      {status && <p role="status" className={status.ok ? 'rounded-md bg-primary/10 p-3 text-sm font-semibold text-primary' : 'text-sm text-destructive'}>{status.text}</p>}
    </form>
  </section>;
}
