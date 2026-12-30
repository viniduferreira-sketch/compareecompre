/**
 * Rules for the short-lived copies of public pages. Only pages that are the same for every visitor are copied:
 * no admin, no signed-in areas, no request that carries a session, and no filtered or searched list.
 */
export const PAGE_FRESH_SECONDS = 300;
export const PAGE_STALE_SECONDS = 3600;
export const PAGE_MAX_BYTES = 1_500_000;
export const PUBLIC_CACHE_CONTROL = `public, max-age=0, s-maxage=${PAGE_FRESH_SECONDS}, stale-while-revalidate=${PAGE_STALE_SECONDS}`;
export const PRIVATE_CACHE_CONTROL = 'private, no-store';

const EXACT = new Set(['/', '/blog', '/quedas-de-preco', '/ofertas', '/sobre-nos', '/como-comparamos', '/contato', '/termos-de-uso',
  '/politica-de-privacidade', '/lojas-monitoradas', '/autor/eduardo-ferreira']);
const PREFIXES = ['/categoria/', '/blog/'];
const PRIVATE_PREFIXES = ['/admin', '/auth', '/blog-preview', '/alerta'];

const cleanPath = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname) || '/';

/** A request that identifies someone: a sign-in cookie or an Authorization header. */
export function hasSession(headers: Headers): boolean {
  if (headers.get('authorization')) return true;
  return /(?:^|;\s*)(?:sb-[^=;]*|[^=;]*auth-token[^=;]*|[^=;]*session[^=;]*)=/i.test(headers.get('cookie') ?? '');
}

export function isPrivatePath(pathname: string): boolean {
  const path = cleanPath(pathname);
  return PRIVATE_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}.`));
}

/** Internal areas (admin panel and article previews): closed to search engines. */
export const INTERNAL_PREFIXES = ['/admin', '/blog-preview'];
export function isInternalPath(pathname: string): boolean {
  const path = cleanPath(pathname);
  return INTERNAL_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
}

/** The copy's key, or null when the request must always be rendered. Only `pagina` (2–50) is accepted as a parameter. */
export function pageCacheKey(method: string, url: string, headers: Headers, build: string): string | null {
  if (method !== 'GET' || hasSession(headers)) return null;
  const { pathname, searchParams } = new URL(url);
  const path = cleanPath(pathname);
  if (isPrivatePath(path) || !(EXACT.has(path) || PREFIXES.some(prefix => path.startsWith(prefix)))) return null;
  const names = [...searchParams.keys()];
  if (names.some(name => name !== 'pagina') || names.length > 1) return null;
  const page = searchParams.get('pagina');
  if (page !== null && !(/^\d{1,2}$/.test(page) && Number(page) >= 2 && Number(page) <= 50)) return null;
  return `${build}:${path}${page ? `?pagina=${page}` : ''}`;
}

/** fresh: serve the copy; stale: serve it and renew in the background; miss: render now. */
export function cacheState(storedAt: number, now: number): 'fresh' | 'stale' | 'miss' {
  const age = (now - storedAt) / 1000;
  if (!Number.isFinite(age) || age < 0) return 'miss';
  return age <= PAGE_FRESH_SECONDS ? 'fresh' : age <= PAGE_FRESH_SECONDS + PAGE_STALE_SECONDS ? 'stale' : 'miss';
}

/** Only complete public HTML pages are copied: status 200, no cookie being set, not marked private by the page itself. */
export function storable(status: number, headers: Headers): boolean {
  if (status !== 200 || !(headers.get('content-type') ?? '').includes('text/html') || headers.has('set-cookie')) return false;
  return !/private|no-store/i.test(headers.get('cache-control') ?? '');
}
