import { categorySlug } from './category-pages';
import { typeInText } from './product-taxonomy';

/** Blog categories that belong to each site department (department slug → blog category slugs). */
export const DEPARTMENT_BLOG_SLUGS: Readonly<Record<string, readonly string[]>> = {
  eletronicos: ['eletronicos', 'informatica', 'audio', 'tvs'],
  moda: ['moda', 'moda-e-esporte'], esportes: ['esportes', 'moda-e-esporte'],
  casa: ['casa', 'casa-e-cozinha'], beleza: ['beleza-e-saude', 'beleza'],
  celulares: ['celulares'], games: ['games'], brinquedos: ['brinquedos'], automotivo: ['automotivo'],
  'ferramentas-e-construcao': ['ferramentas-e-construcao'], 'livros-e-papelaria': ['livros-e-papelaria'],
  'alimentos-e-bebidas': ['alimentos-e-bebidas'],
};

export type DistributablePost = { id: string; titulo: string; categoria_id: string | null; publicado_em: string | null; categorySlug: string | null };
export type Target = { department: string; type?: string | null | undefined };

/** The subcategory an article is about: the site taxonomy applied to its own title. */
export const postType = (post: Pick<DistributablePost, 'titulo'>) => typeInText(post.titulo)?.name ?? null;
/** An article about a known subcategory belongs to that subcategory's department (so a shoe guide filed under
 * "Moda e esporte" never lands on sports pages); other articles belong to the departments of their blog category. */
const inDepartment = (post: DistributablePost, department: string) => {
  const rule = typeInText(post.titulo);
  if (rule) return rule.department === department;
  return !!post.categorySlug && (DEPARTMENT_BLOG_SLUGS[categorySlug(department)] ?? []).includes(post.categorySlug);
};
const byDate = <T extends DistributablePost>(posts: T[]) => [...posts].sort((a, b) => Date.parse(b.publicado_em ?? '') - Date.parse(a.publicado_em ?? ''));

/** Articles of the subcategory; only when none exist, articles of the parent department; otherwise nothing. */
export function postsForTarget<T extends DistributablePost>(posts: T[], target: Target, limit = 4): T[] {
  const sorted = byDate(posts);
  const own = target.type ? sorted.filter(p => postType(p) === target.type) : [];
  return (own.length ? own : sorted.filter(p => inDepartment(p, target.department))).slice(0, limit);
}

/** Store pages: subcategories the store has most, then its main departments; never a fixed set. */
export function postsForStore<T extends DistributablePost>(posts: T[], targets: Target[], limit = 4): T[] {
  const sorted = byDate(posts), out: T[] = [];
  const add = (list: T[]) => { for (const p of list) if (out.length < limit && !out.some(o => o.id === p.id)) out.push(p); };
  for (const t of targets) if (t.type) add(sorted.filter(p => postType(p) === t.type));
  for (const t of targets) add(sorted.filter(p => inDepartment(p, t.department)));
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
