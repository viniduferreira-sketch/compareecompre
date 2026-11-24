import { blogPublicClient } from './blog-public.server';

/** Manual SEO decisions live outside import records so future syncs cannot overwrite them. */
export async function readProductIndexingPermission(id: string): Promise<boolean> {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) return false;
  try {
    const result = await blogPublicClient(url, key).from('product_indexing_settings')
      .select('permitir_index').eq('object_id', id).maybeSingle();
    if (result.error) {
      console.warn('Product indexing authorization unavailable; keeping noindex.', result.error.message);
      return false;
    }
    return result.data?.permitir_index === true;
  } catch {
    console.warn('Product indexing authorization read failed; keeping noindex.');
    return false;
  }
}