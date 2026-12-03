import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { countEditorialWords, isEditorialIndexable } from './page-editorial';

const pageSchema = z.object({ type: z.enum(['categoria', 'subcategoria', 'loja']), key: z.string().trim().min(1).max(200) });

/** Public: the sanitized editorial HTML of one page and whether it qualifies for indexing. */
export const getPageEditorial = createServerFn({ method: 'GET' }).inputValidator((i: z.input<typeof pageSchema>) => pageSchema.parse(i)).handler(async ({ data }) => {
  const { blogPublicClient } = await import('@/lib/blog-public.server');
  const db = blogPublicClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_PUBLISHABLE_KEY']!);
  const row = await db.from('page_editorials').select('content_md').eq('page_type', data.type).eq('page_key', data.key).maybeSingle();
  if (row.error) throw new Error('Não foi possível ler o texto editorial.');
  const md = row.data?.content_md ?? '';
  if (!md.trim()) return { html: '', indexable: false };
  const [{ marked }, { sanitizeArticle }] = await Promise.all([import('marked'), import('@/lib/blog-sanitize')]);
  return { html: sanitizeArticle(marked.parse(md, { async: false })), indexable: isEditorialIndexable(md) };
});
export const pageEditorialQuery = (type: 'categoria' | 'subcategoria' | 'loja', key: string) => queryOptions({ queryKey: ['page-editorial', type, key], staleTime: 300_000, queryFn: () => getPageEditorial({ data: { type, key } }) });
/** Editorial is optional for visitors: a read failure keeps the page open, as noindex. */
export const loadPageEditorial = (client: { ensureQueryData: (o: ReturnType<typeof pageEditorialQuery>) => Promise<{ html: string; indexable: boolean }> }, type: 'categoria' | 'subcategoria' | 'loja', key: string) =>
  client.ensureQueryData(pageEditorialQuery(type, key)).catch(e => { console.error('Page editorial unavailable', type, key, e instanceof Error ? e.message : e); return { html: '', indexable: false }; });

async function assertAdmin(supabase: { rpc: (fn: 'caller_is_admin') => PromiseLike<{ data: unknown; error: unknown }> }) {
  const { data, error } = await supabase.rpc('caller_is_admin');
  if (error || data !== true) throw new Error('Acesso restrito a administradores.');
}

export const listEditorialPagesAdmin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  setResponseHeader('Cache-Control', 'no-store');
  await assertAdmin(context.supabase);
  const { listEditorialPages } = await import('./editorial-pages.server');
  return listEditorialPages();
});

export const saveEditorial = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((i: z.input<typeof pageSchema> & { content: string }) => pageSchema.extend({ content: z.string().max(50000) }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const content = data.content.trim();
    const result = content
      ? await context.supabase.from('page_editorials').upsert({ page_type: data.type, page_key: data.key, content_md: content, updated_at: new Date().toISOString() })
      : await context.supabase.from('page_editorials').delete().eq('page_type', data.type).eq('page_key', data.key);
    if (result.error) throw new Error('Não foi possível salvar o texto editorial.');
    return { words: countEditorialWords(content) };
  });
