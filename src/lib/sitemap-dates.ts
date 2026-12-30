/**
 * Where each sitemap address gets its <lastmod>: always the date its own content last changed, never the day the sitemap was built.
 * Institutional pages change only when their text is edited, so their dates are written here and must be updated with the text.
 */
export const INSTITUTIONAL_UPDATED: Readonly<Record<string, string>> = {
  '/como-comparamos': '2026-11-16',
  '/contato': '2026-12-03',
  '/sobre-nos': '2026-12-03',
  '/termos-de-uso': '2026-09-13',
  '/politica-de-privacidade': '2026-12-18',
};
/** Pages whose content is the offers themselves: use public product dates, at day precision. */
export const CATALOG_PAGES: readonly string[] = ['/', '/ofertas', '/quedas-de-preco', '/lojas-monitoradas'];
/** Pages that list blog articles: they change with the newest article change. */
export const BLOG_LIST_PAGES: readonly string[] = ['/blog', '/autor/eduardo-ferreira'];

const valid = (value: string | null | undefined) => (value && Number.isFinite(Date.parse(value)) ? value : undefined);
export const latestDate = (...values: Array<string | null | undefined>) =>
  values.reduce<string | undefined>((best, value) => { const v = valid(value); return v && (!best || Date.parse(v) > Date.parse(best)) ? v : best; }, undefined);

export const publicCatalogDay = (value: string | null | undefined) => {
  const date = valid(value);
  return date ? new Date(date).toISOString().slice(0, 10) : undefined;
};

/** The date for a fixed page, or undefined when no real source exists (the address is then listed without a date). */
export function staticPageLastmod(path: string, sources: { catalog?: string | null | undefined; blog?: string | null | undefined; coupons?: string | null | undefined }): string | undefined {
  if (INSTITUTIONAL_UPDATED[path]) return INSTITUTIONAL_UPDATED[path];
  if (path === '/') return latestDate(publicCatalogDay(sources.catalog), sources.blog);
  if (CATALOG_PAGES.includes(path)) return publicCatalogDay(sources.catalog);
  if (BLOG_LIST_PAGES.includes(path)) return valid(sources.blog);
  if (path === '/cupons') return valid(sources.coupons);
  return undefined;
}

export type CategoryPosts = { count: number; lastmod: string | undefined };
/** Visible articles per blog category: how many, and when the newest change happened. */
export function blogCategoryStats(posts: ReadonlyArray<{ categoria_id: string | null; atualizado_em: string | null }>): Map<string, CategoryPosts> {
  const stats = new Map<string, CategoryPosts>();
  for (const post of posts) {
    if (!post.categoria_id) continue;
    const current = stats.get(post.categoria_id) ?? { count: 0, lastmod: undefined };
    stats.set(post.categoria_id, { count: current.count + 1, lastmod: latestDate(current.lastmod, post.atualizado_em) });
  }
  return stats;
}
