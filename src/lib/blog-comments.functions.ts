import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { commentSchema, commentSlugSchema, commentErrorMessage, moderationSchema, PUBLIC_COMMENT_COLUMNS, type AdminComment, type CommentInput, type PublicComment } from './blog-comments';

/** Approved comments of one article. Runs as a visitor, who cannot read the e-mail column at all. */
export const listBlogComments = createServerFn({ method: 'GET' }).inputValidator((v: { slug: string }) => commentSlugSchema.parse(v)).handler(async ({ data }): Promise<PublicComment[]> => {
  const { blogPublicClient } = await import('./blog-public.server');
  const db = blogPublicClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_PUBLISHABLE_KEY']!);
  const rows = await db.from('blog_comments').select(PUBLIC_COMMENT_COLUMNS).eq('post_slug', data.slug).eq('status', 'approved').order('created_at').order('id').limit(300);
  if (rows.error) throw new Error('Não foi possível carregar os comentários.');
  return rows.data ?? [];
});

/** Public form. Runs as a visitor: the database forces "pending" and applies the spam limits. */
export const submitBlogComment = createServerFn({ method: 'POST' }).inputValidator((v: CommentInput) => commentSchema.parse(v)).handler(async ({ data }) => {
  if (data.website) return { ok: true }; // honeypot: answer as if accepted, store nothing
  const { blogPublicClient } = await import('./blog-public.server');
  const db = blogPublicClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_PUBLISHABLE_KEY']!);
  const { error } = await db.from('blog_comments').insert({ post_slug: data.slug, author_name: data.name, author_email: data.email ? data.email.toLowerCase() : null, content: data.content });
  if (error) throw new Error(commentErrorMessage(error.message));
  return { ok: true };
});

type AdminContext = { supabase: typeof import('@/integrations/supabase/client').supabase; userId: string };
async function requireAdmin(context: AdminContext) {
  setResponseHeader('Cache-Control', 'private, no-store');
  const role = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
  if (role.error || !role.data) throw new Error('Comentários restritos ao administrador.');
}

export const listAdminComments = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: { status: 'pending' | 'approved' }) => z.object({ status: z.enum(['pending', 'approved']) }).parse(v)).handler(async ({ context, data }): Promise<{ comments: AdminComment[]; pending: number; approved: number }> => {
  await requireAdmin(context);
  const [rows, pending, approved] = await Promise.all([
    context.supabase.from('blog_comments').select('id,post_slug,author_name,author_email,content,status,admin_reply,admin_replied_at,created_at,approved_at').eq('status', data.status).order('created_at', { ascending: false }).order('id').limit(200),
    context.supabase.from('blog_comments').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    context.supabase.from('blog_comments').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
  ]);
  if (rows.error || pending.error || approved.error) throw new Error('Não foi possível ler os comentários.');
  const slugs = [...new Set((rows.data ?? []).map((c) => c.post_slug))];
  const posts = slugs.length ? await context.supabase.from('posts').select('slug,titulo').in('slug', slugs) : { data: [], error: null };
  if (posts.error) throw new Error('Não foi possível ler os artigos dos comentários.');
  const titles = new Map((posts.data ?? []).map((p) => [p.slug, p.titulo]));
  return { comments: (rows.data ?? []).map((c) => ({ ...c, post_title: titles.get(c.post_slug) ?? null })), pending: pending.count ?? 0, approved: approved.count ?? 0 };
});

/** Approve, save the author's reply, or both at once. An empty reply removes it. */
export const moderateBlogComment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: z.input<typeof moderationSchema>) => moderationSchema.parse(v)).handler(async ({ context, data }) => {
  await requireAdmin(context);
  const now = new Date().toISOString();
  const change: { status?: string; approved_at?: string; admin_reply?: string | null; admin_replied_at?: string | null } = {};
  if (data.approve) { change.status = 'approved'; change.approved_at = now; }
  if (data.reply !== undefined) { change.admin_reply = data.reply || null; change.admin_replied_at = data.reply ? now : null; }
  if (!Object.keys(change).length) throw new Error('Nada a alterar.');
  let query = context.supabase.from('blog_comments').update(change).eq('id', data.id);
  if (data.approve) query = query.neq('status', 'approved'); // keep the first approval date
  const { data: rows, error } = await query.select('id');
  if (error) throw new Error('Não foi possível salvar a alteração.');
  if (!rows?.length && data.approve && data.reply !== undefined) {
    const again = await context.supabase.from('blog_comments').update({ admin_reply: change.admin_reply ?? null, admin_replied_at: change.admin_replied_at ?? null }).eq('id', data.id).select('id');
    if (again.error || !again.data?.length) throw new Error('Comentário não encontrado.');
  } else if (!rows?.length && !data.approve) throw new Error('Comentário não encontrado.');
  return { ok: true };
});

export const deleteBlogComment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: { id: string }) => z.object({ id: z.string().uuid() }).parse(v)).handler(async ({ context, data }) => {
  await requireAdmin(context);
  const { data: rows, error } = await context.supabase.from('blog_comments').delete().eq('id', data.id).select('id');
  if (error) throw new Error('Não foi possível excluir o comentário.');
  if (!rows?.length) throw new Error('Comentário não encontrado.');
  return { ok: true };
});
