import { SITE_CATEGORIES } from './storefront-mix';

const norm = (word: string) => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Words that rarely describe the product itself; ignored first when a search finds nothing. */
const LOW_VALUE_WORDS = new Set([
  'barato', 'barata', 'baratos', 'baratas', 'melhor', 'melhores', 'bom', 'boa', 'bons', 'boas', 'promocao', 'oferta', 'ofertas', 'desconto', 'menor', 'preco', 'precos', 'novo', 'nova', 'original',
  'de', 'da', 'do', 'das', 'dos', 'para', 'pra', 'pro', 'com', 'sem', 'e', 'ou', 'o', 'a', 'os', 'as', 'um', 'uma', 'em', 'no', 'na', 'nos', 'nas', 'por',
]);

/**
 * Searches to try, in order, after the original finds nothing: first without low-value words,
 * then dropping the last remaining word each time (never below one word).
 */
export function relaxedQueries(query: string): string[] {
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const core = words.filter((word) => !LOW_VALUE_WORDS.has(norm(word)));
  const base = core.length ? core : words;
  const candidates = [base.join(' ')];
  for (let size = base.length - 1; size >= 1; size--) candidates.push(base.slice(0, size).join(' '));
  const original = words.join(' ');
  return [...new Set(candidates)].filter((candidate) => candidate !== original);
}

/** Meaningful words of a search, used to find the category closest to it. */
export function significantWords(query: string): string[] {
  return [...new Set(query.trim().split(/\s+/).filter((word) => word && !LOW_VALUE_WORDS.has(norm(word))))].slice(0, 6);
}

/** Site category with the most matching products across the search words (counts per word, by category). */
export function nearestCategory(countsPerWord: Array<Record<string, number> | undefined>): string | null {
  const totals = new Map<string, number>();
  for (const counts of countsPerWord) for (const [name, count] of Object.entries(counts ?? {})) {
    const category = SITE_CATEGORIES.find((site) => norm(site) === norm(name));
    if (category && count > 0) totals.set(category, (totals.get(category) ?? 0) + count);
  }
  let best: string | null = null;
  for (const [category, total] of totals) if (best === null || total > (totals.get(best) ?? 0)) best = category;
  return best;
}
