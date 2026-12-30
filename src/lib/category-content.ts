import { z } from 'zod';
import { GENERAL_BLOG_GUIDES } from './blog-promotions';
/** Blog categories use the site's own department slugs (the old mixed ones were merged). */
export const CATEGORY_BLOG_SLUGS: Record<string, readonly string[]> = {
  casa: ['casa'], eletronicos: ['eletronicos'], moda: ['moda'], esportes: ['esportes'], beleza: ['beleza'],
  celulares: ['celulares'], games: ['games'],
};
export function selectBuyingGuides<T extends { slug: string; status: string; publicado_em: string | null }>(categoryPosts: T[], generalPosts: T[], now = Date.now()) {
  const isPublic = (p: T) => p.status === 'publicado' && p.publicado_em && Date.parse(p.publicado_em) <= now;
  const selected = categoryPosts.filter(isPublic).filter(p => !GENERAL_BLOG_GUIDES.some(slug => slug === p.slug)).slice(0, 4);
  for (const slug of GENERAL_BLOG_GUIDES) {
    const post = generalPosts.find(p => p.slug === slug && isPublic(p));
    if (post && !selected.some(p => p.slug === post.slug)) selected.push(post);
  }
  return selected;
}
export const categoryContentSchema = z.object({
  slug: z.string(), introduction: z.string(),
  faq: z.array(z.object({ question: z.string().min(1), answer: z.string().min(1) })),
  guide_slugs: z.array(z.string()),
});
export type CategoryContent = z.infer<typeof categoryContentSchema>;
const faqItemSchema = categoryContentSchema.shape.faq.element;
/**
 * Reads a stored category row without ever throwing: invalid FAQ entries are dropped (a FAQ that is
 * not a list becomes empty) and other malformed fields fall back to empty, so the page opens without them.
 */
export function parseCategoryContent(row: unknown): CategoryContent | null {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
  const r = row as Record<string, unknown>;
  const faq = Array.isArray(r['faq']) ? r['faq'].flatMap(item => { const parsed = faqItemSchema.safeParse(item); return parsed.success ? [parsed.data] : []; }) : [];
  return {
    slug: typeof r['slug'] === 'string' ? r['slug'] : '',
    introduction: typeof r['introduction'] === 'string' ? r['introduction'] : '',
    faq,
    guide_slugs: Array.isArray(r['guide_slugs']) ? r['guide_slugs'].filter((v): v is string => typeof v === 'string') : [],
  };
}
export function showCategoryContent(page = 1) { return page === 1; }
export function selectCategoryGuides<T extends { slug: string; status: string; publicado_em: string | null }>(posts: T[], slugs: string[], now = Date.now()): T[] {
  const wanted = [...new Set(slugs)];
  return wanted.flatMap(slug => {
    const post = posts.find(p => p.slug === slug && p.status === 'publicado' && p.publicado_em && Date.parse(p.publicado_em) <= now);
    return post ? [post] : [];
  }).slice(0, 3);
}
export function categoryFaqHead(content: CategoryContent | null) {
  return content?.faq.length ? [{ type: 'application/ld+json', children: JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: content.faq.map(item => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })) }).replace(/</g, '\\u003c') }] : [];
}