import type { Database } from '@/integrations/supabase/types';
import { blogPublicClient, enrichArticles } from './blog-public.server';
import type { DistributablePost } from './blog-distribution';

type Row = Database['public']['Tables']['posts']['Row'];
export type DistributionRow = Row & DistributablePost & { category: { nome: string; slug: string } | null };

/** Every article already published (status and date both checked), newest first, with its blog category. */
export async function publishedPosts(): Promise<{ db: ReturnType<typeof blogPublicClient>; posts: DistributionRow[] }> {
  const url = process.env['SUPABASE_URL'], key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error('Artigos indisponíveis.');
  const db = blogPublicClient(url, key);
  const now = new Date().toISOString();
  const [posts, categories] = await Promise.all([
    db.from('posts').select('*').eq('status', 'publicado').not('publicado_em', 'is', null).lte('publicado_em', now).order('publicado_em', { ascending: false }).limit(1000),
    db.from('categorias').select('id,nome,slug'),
  ]);
  if (posts.error || categories.error) throw new Error('Não foi possível carregar os artigos.');
  return { db, posts: (posts.data ?? []).map(p => {
    const category = categories.data?.find(c => c.id === p.categoria_id) ?? null;
    return { ...p, categorySlug: category?.slug ?? null, category: category ? { nome: category.nome, slug: category.slug } : null };
  }) };
}
export async function enrichDistributed(db: ReturnType<typeof blogPublicClient>, rows: DistributionRow[]) {
  return enrichArticles(db, rows.map(({ categorySlug: _c, category: _k, ...row }) => row as Row));
}
