import { normalizePolicyText } from './content-policy';

/** Letter sizes (P, M, G, GG and their common extensions such as PP, XG, 2GG). */
const LETTER_SIZE = /^(pp|p|m|g|gg|xg|xgg|eg|egg|g[1-9]|[1-9]gg|[1-9]xg)$/;
/** Plain numbers are size tokens (e.g. 38, 42, 7 8 from "7-8 anos"). */
const NUMBER = /^\d{1,2}$/;
const COLOUR_WORDS = new Set([
  'preto', 'preta', 'branco', 'branca', 'azul', 'vermelho', 'vermelha', 'verde', 'amarelo', 'amarela', 'rosa', 'roxo', 'roxa',
  'cinza', 'marrom', 'bege', 'laranja', 'dourado', 'dourada', 'prata', 'prateado', 'prateada', 'chumbo', 'grafite', 'marinho',
  'vinho', 'nude', 'caramelo', 'creme', 'lilas', 'violeta', 'turquesa', 'bordo', 'off', 'white', 'black', 'blue', 'red', 'green',
  'pink', 'grey', 'gray', 'multicolor', 'colorido', 'colorida', 'mescla', 'claro', 'clara', 'escuro', 'escura',
]);

/** Store + title without size (P, M, G, GG or number) and colour words; `colour` is the record's declared colour, also stripped. */
export function priceDropProductKey(store: string, title: string, colour?: string | null): string {
  const declared = new Set(normalizePolicyText(colour ?? '').split(' ').filter(Boolean));
  const words = normalizePolicyText(title).split(' ')
    .filter(w => w && w !== 'anos' && !LETTER_SIZE.test(w) && !NUMBER.test(w) && !COLOUR_WORDS.has(w) && !declared.has(w));
  return `${normalizePolicyText(store)}|${words.join(' ')}`;
}

/** Keeps the first item (largest drop, input order) per product key and at most `perStore` cards per store. */
export function onePerProduct<T>(items: T[], keyOf: (item: T) => { store: string; key: string }, perStore = 15): T[] {
  const seen = new Set<string>();
  const perStoreCount = new Map<string, number>();
  const out: T[] = [];
  for (const item of items) {
    const { store, key } = keyOf(item);
    if (seen.has(key)) continue;
    const storeKey = normalizePolicyText(store);
    const count = perStoreCount.get(storeKey) ?? 0;
    if (count >= perStore) continue;
    seen.add(key);
    perStoreCount.set(storeKey, count + 1);
    out.push(item);
  }
  return out;
}
