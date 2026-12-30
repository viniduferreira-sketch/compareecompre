/** Category, subcategory and store pages are indexable only with a real editorial text of at least this many words. */
export const EDITORIAL_MIN_WORDS = 150;
export type EditorialPageType = 'categoria' | 'subcategoria' | 'loja';

/** Counts words of the visible text, ignoring markdown syntax and link URLs. */
export function countEditorialWords(markdown: string | null | undefined): number {
  if (!markdown) return 0;
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ');
  return text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

export const isEditorialIndexable = (markdown: string | null | undefined) => countEditorialWords(markdown) >= EDITORIAL_MIN_WORDS;

export const editorialKey = {
  categoria: (slug: string) => slug,
  subcategoria: (slug: string, tipo: string) => `${slug}/${tipo}`,
  loja: (slug: string) => slug,
};

type Meta = Record<string, unknown>;
/** Pages without enough editorial text keep showing everything but become noindex, follow. */
export function applyEditorialRobots<T extends { meta?: Meta[] }>(head: T, indexable: boolean): T {
  if (indexable || !head.meta) return head;
  return { ...head, meta: [...head.meta.filter(m => m['name'] !== 'robots'), { name: 'robots', content: 'noindex, follow' }] };
}
