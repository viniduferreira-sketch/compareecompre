import type { FilterNode } from './catalog-filter';
import { productTypeRule } from './product-taxonomy';

/** Types that hold parts and accessories of a main product; they go last when the visitor searched the product itself. */
export const ACCESSORY_TYPES: readonly string[] = [
  'Peças de reposição', 'Peças e reparos', 'Capas e películas', 'Suportes', 'Controles remotos', 'Cabos e adaptadores',
  'Cabos, switches e adaptadores', 'Carregadores e baterias', 'Acessórios para games',
];

export type SearchRanking = { prefer?: FilterNode; demote?: FilterNode };

/**
 * Ranking hints for a typed search, from the same rules that classify products: the type the words name goes first
 * ("geladeira" → Geladeiras e freezers) and parts/accessories go last, unless the words name a part or accessory.
 */
export function searchRanking(query: string): SearchRanking {
  const text = query.trim();
  if (!text) return {};
  const type = productTypeRule({ title: text })?.name ?? null;
  const demote: FilterNode | undefined = type && ACCESSORY_TYPES.includes(type) ? undefined : { or: ACCESSORY_TYPES.map(v => ({ f: 'site_type', v })) };
  return { ...(type ? { prefer: { f: 'site_type', v: type } } : {}), ...(demote ? { demote } : {}) };
}
