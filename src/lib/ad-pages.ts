/**
 * Pages that carry the AdSense script: only pages with our own text (home, blog, guides, category editorials,
 * price-drop list, author and institutional texts). Product pages, search, comparison, store listings, forms and
 * legal texts get no ads, so ads never sit on pages without editorial content ("low value content" rule).
 */
const AD_PREFIXES = ['/blog', '/autor/', '/categoria/', '/quedas-de-preco', '/sobre-nos', '/como-comparamos'];

export function pageAllowsAds(pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0] || '/';
  if (path === '/') return true;
  return AD_PREFIXES.some(prefix => path === prefix || path.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`) || path === prefix.replace(/\/$/, ''));
}
