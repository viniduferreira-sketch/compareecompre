import { fetchDepartmentTaxonomy } from '@/lib/listing-search.queries';
import { monitoredStores } from '@/lib/monitored-stores';
import { searchPublicProducts } from '@/lib/public-product-search';
import { canonicalStoreSlug } from '@/lib/store-pages';
import { countEditorialWords, editorialKey, EDITORIAL_MIN_WORDS, type EditorialPageType } from '@/lib/page-editorial';
import { categoryBySlug } from '@/lib/category-pages';

export type EditorialPage = { type: EditorialPageType; key: string; label: string; path: string; products: number; words: number; indexable: boolean; content: string; updatedAt: string | null };

async function readEditorials() {
  const { blogPublicClient } = await import('@/lib/blog-public.server');
  const db = blogPublicClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_PUBLISHABLE_KEY']!);
  const map = new Map<string, { content: string; updatedAt: string }>();
  for (let offset = 0; ; offset += 500) {
    const rows = await db.from('page_editorials').select('page_type,page_key,content_md,updated_at').order('page_type').order('page_key').range(offset, offset + 499);
    if (rows.error) throw new Error('Não foi possível ler os textos editoriais.');
    for (const r of rows.data ?? []) map.set(`${r.page_type}:${r.page_key}`, { content: r.content_md, updatedAt: r.updated_at });
    if ((rows.data?.length ?? 0) < 500) break;
  }
  return map;
}

/** Every public category, subcategory (with its own page) and store page, with its editorial status. */
export async function listEditorialPages(): Promise<EditorialPage[]> {
  const { readPublicStoreIdentities } = await import('@/lib/public-store-identities.server');
  const [taxonomy, identities, counts, editorials] = await Promise.all([
    fetchDepartmentTaxonomy(), readPublicStoreIdentities(), searchPublicProducts({ limit: 0, facets: ['store'] }), readEditorials(),
  ]);
  const pages: EditorialPage[] = [];
  const add = (type: EditorialPageType, key: string, label: string, path: string, products: number) => {
    const e = editorials.get(`${type}:${key}`), words = countEditorialWords(e?.content);
    pages.push({ type, key, label, path, products, words, indexable: words >= EDITORIAL_MIN_WORDS, content: e?.content ?? '', updatedAt: e?.updatedAt ?? null });
  };
  for (const d of taxonomy) {
    if (!d.total) continue;
    const label = categoryBySlug(d.slug)?.label ?? d.department;
    add('categoria', editorialKey.categoria(d.slug), label, `/categoria/${d.slug}`, d.total);
    for (const t of d.types) if (t.page) add('subcategoria', editorialKey.subcategoria(d.slug, t.slug), `${t.type} (${label})`, `/categoria/${d.slug}/${t.slug}`, t.count);
  }
  for (const s of monitoredStores(identities, counts.facets?.['store'] ?? {})) {
    const slug = canonicalStoreSlug(s.href.slice('/loja/'.length));
    add('loja', editorialKey.loja(slug), s.name, `/loja/${slug}`, s.count);
  }
  return pages.sort((a, b) => b.products - a.products || a.label.localeCompare(b.label, 'pt-BR'));
}
