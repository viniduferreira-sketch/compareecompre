import { searchRanking } from './search-relevance';
/**
 * Translates the site's search requests (the Algolia request shape every listing already builds)
 * into the structured request the PostgreSQL search function accepts. Pure: no network, no secrets.
 */
export type FilterNode =
  | { and: FilterNode[] }
  | { or: FilterNode[] }
  | { not: FilterNode }
  | { f: string; v: string; op?: '=' | '>' | '>=' | '<' | '<=' | '!=' | 'range'; w?: string };

export type CatalogRequest = {
  q?: string; where?: FilterNode; boost?: FilterNode; prefer?: FilterNode; demote?: FilterNode; order?: 'relevance' | 'price_asc' | 'price_desc';
  page?: number; limit?: number; distinct?: boolean; facets?: string[]; maxValues?: number; attrs?: string[]; typo?: boolean;
  /** Extra counts over the same matches (price bands, discount thresholds); PostgreSQL provider only. */
  counts?: FilterNode[];
  /** Only the best N hits of each store (PostgreSQL provider only). */
  per?: number;
};
export type CatalogResponse<T> = {
  hits: T[]; nbHits: number; page: number; nbPages: number; hitsPerPage: number;
  facets?: Record<string, Record<string, number>>;
  counts?: number[];
};

const OPERATORS = ['>=', '<=', '!=', '>', '<', '='] as const;

/** Parses a filter expression such as `price > 0 AND NOT status:"unavailable" AND (store:"A" OR store:"B")`. */
export function parseFilters(input: string | null | undefined): FilterNode | undefined {
  const text = (input ?? '').trim();
  if (!text) return undefined;
  let i = 0;
  const fail = (): never => { throw new Error(`Filtro inválido perto da posição ${i}.`); };
  const skip = () => { while (i < text.length && /\s/.test(text[i]!)) i += 1; };
  const keyword = (word: string) => {
    skip();
    if (text.startsWith(word, i) && !/[\w]/.test(text[i + word.length] ?? ' ')) { i += word.length; return true; }
    return false;
  };
  const value = (): string => {
    skip();
    if (text[i] === '"' || text[i] === "'") {
      const quote = text[i]!; let out = ''; i += 1;
      while (i < text.length && text[i] !== quote) {
        if (text[i] === '\\' && i + 1 < text.length) { out += text[i + 1]; i += 2; } else { out += text[i]; i += 1; }
      }
      if (text[i] !== quote) fail();
      i += 1;
      return out;
    }
    const start = i;
    while (i < text.length && !/[\s()]/.test(text[i]!)) i += 1;
    if (i === start) fail();
    return text.slice(start, i);
  };
  const condition = (): FilterNode => {
    skip();
    const start = i;
    while (i < text.length && /[\w.]/.test(text[i]!)) i += 1;
    const f = text.slice(start, i);
    if (!f) fail();
    skip();
    if (text[i] === ':') {
      i += 1;
      const v = value();
      const mark = i;
      if (keyword('TO')) return { f, op: 'range', v, w: value() };
      i = mark;
      return { f, v };
    }
    const op = OPERATORS.find(candidate => text.startsWith(candidate, i));
    if (!op) fail();
    i += op!.length;
    return { f, op: op!, v: value() };
  };
  const primary = (): FilterNode => {
    skip();
    if (text[i] === '(') {
      i += 1;
      const node = or();
      skip();
      if (text[i] !== ')') fail();
      i += 1;
      return node;
    }
    return condition();
  };
  const not = (): FilterNode => (keyword('NOT') ? { not: not() } : primary());
  const and = (): FilterNode => {
    const parts = [not()];
    while (keyword('AND')) parts.push(not());
    return parts.length === 1 ? parts[0]! : { and: parts };
  };
  function or(): FilterNode {
    const parts = [and()];
    while (keyword('OR')) parts.push(and());
    return parts.length === 1 ? parts[0]! : { or: parts };
  }
  const node = or();
  skip();
  if (i < text.length) fail();
  return node;
}

/** One facet filter: `store:Nike`, `-store:Nike` or `freeShipping:true`; the value keeps everything after the first colon. */
export function parseFacetFilter(input: string): FilterNode {
  const negative = input.startsWith('-');
  const body = negative ? input.slice(1) : input;
  const colon = body.indexOf(':');
  if (colon <= 0) throw new Error('Filtro inválido.');
  let v = body.slice(colon + 1);
  if (v.length >= 2 && v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1).replace(/\\(.)/g, '$1');
  const node: FilterNode = { f: body.slice(0, colon), v };
  return negative ? { not: node } : node;
}

/** Facet filter lists: outer items are combined with AND, inner arrays with OR. */
export function parseFacetFilters(input: unknown, outer: 'and' | 'or' = 'and'): FilterNode | undefined {
  if (typeof input === 'string') return parseFacetFilter(input);
  if (!Array.isArray(input) || !input.length) return undefined;
  const parts = input.flatMap(item => {
    if (typeof item === 'string') return [parseFacetFilter(item)];
    if (!Array.isArray(item) || !item.length) return [];
    const inner = item.filter((entry): entry is string => typeof entry === 'string').map(parseFacetFilter);
    return inner.length === 1 ? [inner[0]!] : inner.length ? [{ or: inner } as FilterNode] : [];
  });
  if (!parts.length) return undefined;
  return parts.length === 1 ? parts[0]! : outer === 'and' ? { and: parts } : { or: parts };
}

const strings = (input: unknown) => (Array.isArray(input) ? input.filter((item): item is string => typeof item === 'string') : []);

/** The request shape the listings already build, turned into a database request. The index name only carries the ordering. */
export function toCatalogRequest(request: Record<string, unknown>): CatalogRequest {
  const index = typeof request['indexName'] === 'string' ? request['indexName'] : '';
  const order = index.endsWith('_price_asc') ? 'price_asc' : index.endsWith('_price_desc') ? 'price_desc' : 'relevance';
  const parts = [
    parseFilters(typeof request['filters'] === 'string' ? request['filters'] : ''),
    parseFacetFilters(request['facetFilters']),
    ...strings(request['numericFilters']).map(item => parseFilters(item)),
  ].filter((part): part is FilterNode => part !== undefined);
  const boost = parseFacetFilters(request['optionalFilters'], 'or');
  const counts = strings(request['counts']).map(item => parseFilters(item)).filter((part): part is FilterNode => part !== undefined);
  const attrs = strings(request['attributesToRetrieve']);
  const facets = strings(request['facets']);
  const q = typeof request['query'] === 'string' ? request['query'].trim().slice(0, 120) : '';
  const number = (key: string) => (typeof request[key] === 'number' && Number.isFinite(request[key]) ? Math.max(0, Math.floor(request[key] as number)) : undefined);
  const limit = number('hitsPerPage'), page = number('page'), maxValues = number('maxValuesPerFacet'), per = number('perStore');
  return {
    ...(q ? { q } : {}),
    ...(parts.length ? { where: parts.length === 1 ? parts[0]! : { and: parts } } : {}),
    ...(boost ? { boost } : {}),
    // Typed searches by relevance: the type the words name first, parts and accessories last.
    ...(q && order === 'relevance' ? searchRanking(q) : {}),
    order,
    page: page ?? 0, limit: Math.min(1000, limit ?? 20),
    distinct: !(request['distinct'] === false || request['distinct'] === 0),
    ...(facets.length ? { facets, maxValues: Math.min(1000, maxValues ?? 100) } : {}),
    ...(attrs.length && !attrs.includes('*') ? { attrs: attrs.includes('objectID') ? attrs : ['objectID', ...attrs] } : {}),
    ...(request['typoTolerance'] === false ? { typo: false } : {}),
    ...(counts.length ? { counts } : {}),
    ...(per ? { per: Math.min(100, per) } : {}),
  };
}

/** Database answer in the response shape the listings read (hits, nbHits, facets, paging). */
export function toCatalogResponse<T>(raw: unknown): CatalogResponse<T> {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const nbHits = typeof data['nbHits'] === 'number' ? data['nbHits'] : 0;
  const hitsPerPage = typeof data['hitsPerPage'] === 'number' ? data['hitsPerPage'] : 0;
  return {
    hits: Array.isArray(data['hits']) ? data['hits'] as T[] : [],
    nbHits, hitsPerPage,
    page: typeof data['page'] === 'number' ? data['page'] : 0,
    nbPages: hitsPerPage ? Math.ceil(nbHits / hitsPerPage) : 0,
    facets: (data['facets'] && typeof data['facets'] === 'object' ? data['facets'] : {}) as Record<string, Record<string, number>>,
    ...(Array.isArray(data['counts']) ? { counts: data['counts'].map(Number) } : {}),
  };
}
