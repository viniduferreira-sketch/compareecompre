import { blogPublicClient } from './blog-public.server';

/** Manual SEO decisions live outside import records so future syncs cannot overwrite them. */
export async function readProductIndexingPermission(id: string): Promise<boolean> {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) return true;
  try {
    const result = await blogPublicClient(url, key).rpc('product_indexing_permission', { _object_id: id });
    if (result.error) {
      console.warn('Product indexing authorization unavailable; defaulting to the availability rule.', result.error.message);
      return true;
    }
    return result.data !== false;
  } catch {
    console.warn('Product indexing authorization read failed; defaulting to the availability rule.');
    return true;
  }
}