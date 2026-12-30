import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { toObjectId } from './product-code';
import { reviewErrorMessage, reviewProductSchema, reviewSchema, reviewStatsSchema, reviewSummary, type AdminReview, type ReviewInput, type ReviewStat, type ReviewSummary } from './product-reviews';

/** Approved reviews of one product (shared by every page of the same EAN). Runs as a visitor. */
export const listProductReviews = createServerFn({ method: 'GET' }).inputValidator((v: { productId: string }) => reviewProductSchema.parse(v)).handler(async ({ data }): Promise<ReviewSummary> => {
  const { blogPublicClient } = await import('./blog-public.server');
  const db = blogPublicClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_PUBLISHABLE_KEY']!);
  const result = await db.rpc('product_reviews_public', { _object_id: toObjectId(data.productId) });
  if (result.error) throw new Error('Não foi possível carregar as avaliações.');
  return reviewSummary(result.data);
});

/** Stars for product cards: only products with at least one approved review come back. */
export const listReviewStats = createServerFn({ method: 'POST' }).inputValidator((v: { ids: string[] }) => reviewStatsSchema.parse(v)).handler(async ({ data }): Promise<Record<string, ReviewStat>> => {
  if (!data.ids.length) return {};
  const { blogPublicClient } = await import('./blog-public.server');
  const db = blogPublicClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_PUBLISHABLE_KEY']!);
  // Cards send the site's own product codes; the reviews table is keyed by the internal ID.
  const byInternal = new Map(data.ids.map(id => [toObjectId(id), id]));
  const result = await db.rpc('product_review_stats', { _ids: [...byInternal.keys()] });
  if (result.error) return {}; // cards simply show no stars
  return Object.fromEntries((result.data ?? []).filter((row) => row.total > 0).map((row) => [byInternal.get(row.object_id) ?? row.object_id, { total: row.total, average: Number(row.average) }]));
});

/** Public form. Runs as a visitor: the database forces "pending", finds the product and applies the spam limits. */
export const submitProductReview = createServerFn({ method: 'POST' }).inputValidator((v: ReviewInput) => reviewSchema.parse(v)).handler(async ({ data }) => {
  if (data.website) return { ok: true }; // honeypot: answer as if accepted, store nothing
  const { blogPublicClient } = await import('./blog-public.server');
  const db = blogPublicClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_PUBLISHABLE_KEY']!);
  // product_key, title and source are filled by the database trigger; visitors have no grant to send them.
  const { error } = await db.from('product_reviews').insert({ object_id: toObjectId(data.productId), rating: data.rating, solved: data.solved, comment: data.comment || null, author_name: data.name } as never);
  if (error) throw new Error(reviewErrorMessage(error.message));
  return { ok: true };
});

type AdminContext = { supabase: typeof import('@/integrations/supabase/client').supabase; userId: string };
async function requireAdmin(context: AdminContext) {
  setResponseHeader('Cache-Control', 'private, no-store');
  const role = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
  if (role.error || !role.data) throw new Error('Avaliações restritas ao administrador.');
}

export const listAdminReviews = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: { status: 'pending' | 'approved' }) => z.object({ status: z.enum(['pending', 'approved']) }).parse(v)).handler(async ({ context, data }): Promise<{ reviews: AdminReview[]; pending: number; approved: number }> => {
  await requireAdmin(context);
  const [rows, pending, approved] = await Promise.all([
    context.supabase.from('product_reviews').select('id,product_key,object_id,source,product_title,rating,solved,comment,author_name,status,created_at,approved_at').eq('status', data.status).order('created_at', { ascending: false }).order('id').limit(200),
    context.supabase.from('product_reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    context.supabase.from('product_reviews').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
  ]);
  if (rows.error || pending.error || approved.error) throw new Error('Não foi possível ler as avaliações.');
  return { reviews: (rows.data ?? []) as AdminReview[], pending: pending.count ?? 0, approved: approved.count ?? 0 };
});

export const approveProductReview = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: { id: string }) => z.object({ id: z.string().uuid() }).parse(v)).handler(async ({ context, data }) => {
  await requireAdmin(context);
  const { data: rows, error } = await context.supabase.from('product_reviews').update({ status: 'approved', approved_at: new Date().toISOString() }).eq('id', data.id).eq('status', 'pending').select('id');
  if (error) throw new Error('Não foi possível aprovar a avaliação.');
  if (!rows?.length) throw new Error('Avaliação não encontrada ou já aprovada.');
  return { ok: true };
});

export const deleteProductReview = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: { id: string }) => z.object({ id: z.string().uuid() }).parse(v)).handler(async ({ context, data }) => {
  await requireAdmin(context);
  const { data: rows, error } = await context.supabase.from('product_reviews').delete().eq('id', data.id).select('id');
  if (error) throw new Error('Não foi possível excluir a avaliação.');
  if (!rows?.length) throw new Error('Avaliação não encontrada.');
  return { ok: true };
});
