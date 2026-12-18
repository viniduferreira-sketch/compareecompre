import { categorySlug } from './category-pages';
import { typeInText } from './product-taxonomy';

/** Blog categories that belong to each site department (department slug → blog category slugs). */
export const DEPARTMENT_BLOG_SLUGS: Readonly<Record<string, readonly string[]>> = {
  // Áudio, Informática and TVs → Eletrônicos; Casa e cozinha → Casa; Beleza e Saúde → Beleza; Moda e esporte → Moda and Esportes.
  eletronicos: ['eletronicos', 'informatica', 'audio', 'tvs'],
  moda: ['moda', 'moda-e-esporte'], esportes: ['esportes', 'moda-e-esporte'],
  casa: ['casa', 'casa-e-cozinha'], beleza: ['beleza-e-saude', 'beleza'],
  celulares: ['celulares'], games: ['games'], brinquedos: ['brinquedos'], automotivo: ['automotivo'],
  'ferramentas-e-construcao': ['ferramentas-e-construcao'], 'livros-e-papelaria': ['livros-e-papelaria'],
  'alimentos-e-bebidas': ['alimentos-e-bebidas'],
};

export type DistributablePost = { id: string; titulo: string; categoria_id: string | null; publicado_em: string | null; categorySlug: string | null; tags?: readonly string[] };
export type Target = { department: string; type?: string | null | undefined };

/** Blog categories about shopping in general: their articles reach a department only through their tags, never through a word of the title. */
export const GENERAL_BLOG_SLUGS: readonly string[] = ['dicas-de-economia', 'comparativos'];
const titleRule = (post: Pick<DistributablePost, 'titulo'> & { categorySlug?: string | null }) =>
  post.categorySlug && GENERAL_BLOG_SLUGS.includes(post.categorySlug) ? null : typeInText(post.titulo);
/** The subcategory an article is about: the site taxonomy applied to its own title. */
export const postType = (post: Pick<DistributablePost, 'titulo'> & { categorySlug?: string | null }) => titleRule(post)?.name ?? null;
/** Subcategories and departments named by the article's tags (the same taxonomy applied to each tag). */
const tagRules = (post: DistributablePost) => (post.tags ?? []).flatMap(tag => { const rule = typeInText(tag); return rule ? [rule] : []; });
/**
 * How strongly an article belongs to a department: 3 = its title names a subcategory of the department,
 * 2 = its blog category maps to the department (DEPARTMENT_BLOG_SLUGS), 1 = one of its tags names a subcategory of it, 0 = unrelated.
 * General categories (Dicas de economia, Comparativos) map to no department, so they enter only by title or tags.
 */
export function departmentMatch(post: DistributablePost, department: string): 0 | 1 | 2 | 3 {
  if (titleRule(post)?.department === department) return 3;
  if (post.categorySlug && (DEPARTMENT_BLOG_SLUGS[categorySlug(department)] ?? []).includes(post.categorySlug)) return 2;
  return tagRules(post).some(rule => rule.department === department) ? 1 : 0;
}
const inDepartment = <T extends DistributablePost>(sorted: T[], department: string) => sorted.map(post => ({ post, match: departmentMatch(post, department) }))
  .filter(item => item.match > 0).sort((a, b) => b.match - a.match).map(item => item.post);
/** Articles whose title names the subcategory, then those that only tag it. */
const ofType = <T extends DistributablePost>(sorted: T[], type: string) => {
  const titled = sorted.filter(p => postType(p) === type);
  return [...titled, ...sorted.filter(p => !titled.includes(p) && tagRules(p).some(rule => rule.name === type))];
};
const byDate = <T extends DistributablePost>(posts: T[]) => [...posts].sort((a, b) => Date.parse(b.publicado_em ?? '') - Date.parse(a.publicado_em ?? ''));

/** Articles of the subcategory; only when none exist, articles of the parent department; otherwise nothing. */
export function postsForTarget<T extends DistributablePost>(posts: T[], target: Target, limit = 4): T[] {
  const sorted = byDate(posts);
  const own = target.type ? ofType(sorted, target.type) : [];
  if (own.length) return own.slice(0, limit);
  const department = inDepartment(sorted, target.department);
  // On a subcategory or product, an article about a subcategory of another department stays out even when its blog
  // category maps here (a shoe guide filed under "Moda e esporte" never lands on a tennis ball); the department page takes it.
  return (target.type ? department.filter(p => { const rule = titleRule(p); return !rule || rule.department === target.department; }) : department).slice(0, limit);
}

/** Store pages: subcategories the store has most, then its main departments; never a fixed set. */
export function postsForStore<T extends DistributablePost>(posts: T[], targets: Target[], limit = 4): T[] {
  const sorted = byDate(posts), out: T[] = [];
  const add = (list: T[]) => { for (const p of list) if (out.length < limit && !out.some(o => o.id === p.id)) out.push(p); };
  for (const t of targets) if (t.type) add(ofType(sorted, t.type));
  for (const t of targets) add(inDepartment(sorted, t.department));
  return out;
}

/** Store facet `department_type` ("Casa > Pets") → most stocked subcategories first. */
export function storeTargets(facet: Record<string, number> = {}, max = 4): Target[] {
  return Object.entries(facet).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max)
    .map(([value]) => { const [department = '', type] = value.split(' > '); return { department, type: type && type !== 'Outros' ? type : null }; })
    .filter(t => t.department);
}

/** Homepage: most recent articles, one per blog category. */
export function latestByCategory<T extends DistributablePost>(posts: T[], limit = 6): T[] {
  const out: T[] = [];
  for (const p of byDate(posts)) if (out.length < limit && !out.some(o => (o.categoria_id ?? o.id) === (p.categoria_id ?? p.id))) out.push(p);
  return out;
}
