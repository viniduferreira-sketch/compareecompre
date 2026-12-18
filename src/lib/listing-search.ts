import { categorySlug, categoryBySlug, PRODUCT_CATEGORIES, type CategorySearch } from './category-pages';
import { departmentLabel } from './departments';
import { OTHER_TYPE, TYPE_RULES, departmentTypeValue } from './product-taxonomy';
import { attributeDef, attributeValueSlug, type AttributeKey } from './product-attributes';

/** Shared rules for every product list (department, type, offers and search pages). */
export const TYPE_PAGE_MINIMUM = 10;
export const TYPE_FILTER_VISIBLE = 8;
export const DISCOUNT_OPTIONS = [10, 20, 30, 50] as const;
export const PRICE_SHORTCUTS = [
  { label: 'Até R$ 100', min: undefined, max: 100 },
  { label: 'R$ 100 a R$ 300', min: 100, max: 300 },
  { label: 'R$ 300 a R$ 1.000', min: 300, max: 1000 },
  { label: 'R$ 1.000 a R$ 3.000', min: 1000, max: 3000 },
  { label: 'Acima de R$ 3.000', min: 3000, max: undefined },
] as const;

export type TypeRef = { department: string; type: string };
export type FacetCount = { value: string; count: number };
export type ListingFacets = {
  types: Array<TypeRef & { count: number }>;
  brands: FacetCount[];
  stores: FacetCount[];
  freeShipping: number;
  prices: Array<{ label: string; min: number | undefined; max: number | undefined; count: number }>;
  discounts: Array<{ value: number; count: number }>;
  /** Attribute filters of the one chosen type (only those with enough coverage). */
  attributes: Array<{ key: AttributeKey; label: string; values: FacetCount[]; others?: FacetCount[]; note?: string; only?: string }>;
};
export type ListingSelection = {
  types: TypeRef[]; brand?: string | undefined; store?: string | undefined; freeShipping?: boolean | undefined;
  priceMin?: number | undefined; priceMax?: number | undefined; discount?: number | undefined;
  recentDrop?: boolean | undefined;
  attributes: Partial<Record<AttributeKey, string[]>>;
};

export type ListingChange =
  | { kind: 'type'; ref: TypeRef }
  | { kind: 'brand'; value: string | undefined }
  | { kind: 'store'; value: string | undefined }
  | { kind: 'freeShipping'; value: boolean }
  | { kind: 'price'; min: number | undefined; max: number | undefined }
  | { kind: 'discount'; value: number | undefined }
  | { kind: 'recentDrop'; value: boolean }
  | { kind: 'attribute'; key: AttributeKey; value: string };

const TYPE_NAMES = [...new Set([...TYPE_RULES.map(rule => rule.name), OTHER_TYPE])];
/** Types named like their own department get a distinct address, so no subcategory URL repeats its parent's slug (type name → slug). */
export const TYPE_SLUG_OVERRIDES: Readonly<Record<string, string>> = { Celulares: 'smartphones', Brinquedos: 'brinquedos-infantis' };
export const typeSlug = (type: string) => TYPE_SLUG_OVERRIDES[type] ?? categorySlug(type);
export const typeBySlug = (slug: string) => TYPE_NAMES.find(name => typeSlug(name) === slug) ?? null;
/** Type slugs that were split or renamed: old links redirect permanently to the type that kept their main products. */
export const RETIRED_TYPE_SLUGS: Readonly<Record<string, string>> = { 'roteadores-e-redes': 'roteadores-wi-fi', celulares: 'smartphones', brinquedos: 'brinquedos-infantis' };
export const departmentBySlug = (slug: string) => categoryBySlug(slug)?.name ?? null;

/** `tipo` holds type slugs (inside a department) or department/type slug pairs (offers and search). */
export function parseTypeParam(value: string | undefined, department?: string | null): TypeRef[] {
  if (!value) return [];
  const result: TypeRef[] = [];
  for (const part of value.split(',').map(p => p.trim()).filter(Boolean)) {
    const [first, second] = part.includes('/') ? part.split('/') : [undefined, part];
    const dept = first ? departmentBySlug(first) : department ?? null;
    const type = second ? typeBySlug(RETIRED_TYPE_SLUGS[second] ?? second) : null;
    if (dept && type && !result.some(r => r.department === dept && r.type === type)) result.push({ department: dept, type });
  }
  return result;
}
export function formatTypeParam(types: TypeRef[], department?: string | null) {
  if (!types.length) return undefined;
  return types.map(t => department && t.department === department ? typeSlug(t.type) : `${categorySlug(t.department)}/${typeSlug(t.type)}`).join(',');
}

/** Number of filters the visitor chose (shown on the mobile "Filtrar (N)" button). */
export function activeFilterCount(search: CategorySearch) {
  const types = search.tipo ? search.tipo.split(',').filter(Boolean).length : 0;
  const attributes = search.atributos ? search.atributos.split(',').filter(Boolean).length : 0;
  return types + attributes + [search.marca, search.loja, search.frete, search.desconto, search.queda].filter(Boolean).length + (search.preco_min !== undefined || search.preco_max !== undefined ? 1 : 0);
}
export const hasListingFilters = (search: CategorySearch) => activeFilterCount(search) > 0 || Boolean(search.ordem);

const quote = (value: string) => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
export function priceFilter(min?: number, max?: number) {
  return [min !== undefined ? `price >= ${min}` : '', max !== undefined ? `price <= ${max}` : ''].filter(Boolean).join(' AND ');
}

/** Filter pieces per facet so each facet's counts can leave out its own selection. */
export function selectionFilters(selection: ListingSelection) {
  return {
    types: selection.types.length ? [selection.types.map(t => `department_type:${departmentTypeValue(t.department, t.type)}`)] : [],
    brand: selection.brand ? [[`brand:${selection.brand}`]] : [],
    store: selection.store ? [[`store:${selection.store}`]] : [],
    freeShipping: selection.freeShipping ? [['freeShipping:true']] : [],
    price: priceFilter(selection.priceMin, selection.priceMax),
    discount: selection.discount ? `discountPercent >= ${selection.discount}` : '',
  };
}
export const scopeFilter = (department?: string | null, type?: string | null) =>
  [department ? `department:${quote(department)}` : '', department && type ? `department_type:${quote(departmentTypeValue(department, type))}` : ''].filter(Boolean).join(' AND ');

export function parseDepartmentType(value: string): TypeRef | null {
  const index = value.indexOf(' > ');
  return index > 0 ? { department: value.slice(0, index), type: value.slice(index + 3) } : null;
}
/** Facet values with at least one product, largest first; "Outros" always last. */
export function facetCounts(values: Record<string, number> | undefined): FacetCount[] {
  return Object.entries(values ?? {}).filter(([value, count]) => value && value !== 'null' && count > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).map(([value, count]) => ({ value, count }));
}
export function typeCounts(values: Record<string, number> | undefined) {
  return facetCounts(values).flatMap(({ value, count }) => { const ref = parseDepartmentType(value); return ref ? [{ ...ref, count }] : []; })
    .sort((a, b) => Number(a.type === OTHER_TYPE) - Number(b.type === OTHER_TYPE) || b.count - a.count);
}
/** Types grouped by department in the site's department order. */
export function groupTypesByDepartment(types: ListingFacets['types']) {
  return PRODUCT_CATEGORIES.map(c => ({ department: c.name, slug: c.slug, types: types.filter(t => t.department === c.name) })).filter(g => g.types.length);
}

export type DepartmentTaxonomy = Array<{ department: string; slug: string; total: number; types: Array<{ type: string; slug: string; count: number; page: boolean }> }>;
/** Type pages exist only for real types with at least TYPE_PAGE_MINIMUM products. */
export const hasTypePage = (type: string, count: number) => type !== OTHER_TYPE && count >= TYPE_PAGE_MINIMUM;
export function typePageExists(taxonomy: DepartmentTaxonomy, department: string, type: string) {
  return Boolean(taxonomy.find(d => d.department === department)?.types.find(t => t.type === type)?.page);
}
export const typePagePath = (department: string, type: string) => `/categoria/${categorySlug(department)}/${typeSlug(type)}`;

const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const foldName = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** A subcategory named like its department (Celulares in Celulares, Ferramentas in Ferramentas e Construção) is written once. */
export function typeRepeatsDepartment(type: string, department: string) {
  const label = foldName(departmentLabel(department)), name = foldName(type);
  return label === name || foldName(department) === name || label.split(' e ').includes(name);
}
/** "Tênis em Moda", or just "Celulares" when the department has the same name. */
export const typeInDepartment = (type: string, department: string) => typeRepeatsDepartment(type, department) ? type : `${type} em ${departmentLabel(department)}`;
/** One short sentence from the type's real numbers: how many products and their price range. */
export function typeIntroduction(input: { type: string; department: string; total: number; minPrice: number | null; maxPrice: number | null }) {
  let text = `${input.total.toLocaleString('pt-BR')} ${input.total === 1 ? 'produto' : 'produtos'} de ${typeInDepartment(input.type, input.department)}`;
  if (input.minPrice != null && input.maxPrice != null) text += input.minPrice === input.maxPrice ? `, por ${money(input.minPrice)}` : `, com preços de ${money(input.minPrice)} a ${money(input.maxPrice)}`;
  return `${text}.`;
}

export function typeHead(input: { department: string; type: string; page: number; filtered: boolean; description?: string | undefined }) {
  const origin = 'https://compareecompre.com';
  const path = typePagePath(input.department, input.type);
  const url = origin + path + (input.page > 1 && !input.filtered ? `?pagina=${input.page}` : '');
  let title = `${typeInDepartment(input.type, input.department)}: compare preços | Compare e Compre`;
  if (title.length > 60) title = `${input.type}: compare preços | Compare e Compre`;
  if (title.length > 60) title = `${input.type} | Compare e Compre`;
  const description = `${input.description ? `${input.description} ` : ''}Compare preços de ${typeInDepartment(input.type, input.department)} nas lojas parceiras do Compare e Compre e vá à loja para comprar.`;
  const noindex = input.filtered || input.page > 1;
  return {
    meta: [{ title }, { name: 'description', content: description.slice(0, 300) }, { property: 'og:title', content: title }, { property: 'og:description', content: description.slice(0, 300) }, { property: 'og:type', content: 'website' }, { property: 'og:url', content: url }, { name: 'twitter:card', content: 'summary_large_image' }, ...(noindex ? [{ name: 'robots', content: 'noindex, follow' }] : [])],
    links: [{ rel: 'canonical', href: url }],
    scripts: [{ type: 'application/ld+json', children: JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: origin },
      { '@type': 'ListItem', position: 2, name: departmentLabel(input.department), item: `${origin}/categoria/${categorySlug(input.department)}` },
      { '@type': 'ListItem', position: 3, name: input.type, item: origin + path },
    ] }) }],
  };
}

const sameType = (a: TypeRef, b: TypeRef) => a.department === b.department && a.type === b.type;
/** New URL search after one filter change; every change returns to page 1. */
export function applyListingChange<T extends CategorySearch>(search: T, change: ListingChange, department?: string | null): T {
  const next: T = { ...search, pagina: 1 };
  if (change.kind === 'type') {
    const current = parseTypeParam(search.tipo, department);
    const types = current.some(t => sameType(t, change.ref)) ? current.filter(t => !sameType(t, change.ref)) : [...current, change.ref];
    next.tipo = formatTypeParam(types, department);
    // Attribute filters belong to one type; changing the types starts them over.
    next.atributos = undefined;
  } else if (change.kind === 'attribute') {
    const entry = `${attributeDef(change.key).slug}.${attributeValueSlug(change.value)}`;
    const current = (search.atributos ?? '').split(',').filter(Boolean);
    const list = current.includes(entry) ? current.filter(e => e !== entry) : [...current, entry];
    next.atributos = list.length ? list.join(',') : undefined;
  } else if (change.kind === 'brand') next.marca = change.value ? categorySlug(change.value) : undefined;
  else if (change.kind === 'store') next.loja = change.value ? categorySlug(change.value) : undefined;
  else if (change.kind === 'freeShipping') next.frete = change.value ? 'true' : undefined;
  else if (change.kind === 'price') { next.preco_min = change.min; next.preco_max = change.max; }
  else if (change.kind === 'recentDrop') next.queda = change.value ? true : undefined;
  else next.desconto = change.value;
  return next;
}
/** Same filters and order (page ignored): the mobile panel applies only when its draft differs. */
export function sameListingSearch(a: CategorySearch & Record<string, unknown>, b: CategorySearch & Record<string, unknown>) {
  const norm = (s: Record<string, unknown>) => JSON.stringify(Object.entries(s).filter(([k, v]) => k !== 'pagina' && v !== undefined && v !== '').sort(([x], [y]) => x.localeCompare(y)));
  return norm(a) === norm(b);
}
export function clearListingFilters<T extends CategorySearch>(search: T): T {
  return { ...search, tipo: undefined, atributos: undefined, marca: undefined, loja: undefined, frete: undefined, preco_min: undefined, preco_max: undefined, desconto: undefined, queda: undefined, pagina: 1 };
}

/** One chosen type with its own page is that page; otherwise the department page keeps the selection. */
export function departmentTarget(departmentSlug: string, search: CategorySearch, taxonomy: DepartmentTaxonomy) {
  const department = departmentBySlug(departmentSlug);
  const types = department ? parseTypeParam(search.tipo, department) : [];
  const only = types.length === 1 ? types[0] : undefined;
  if (department && only && only.department === department && typePageExists(taxonomy, department, only.type))
    return { to: '/categoria/$slug/$tipo' as const, params: { slug: departmentSlug, tipo: typeSlug(only.type) }, search: { ...search, tipo: undefined } };
  return { to: '/categoria/$slug' as const, params: { slug: departmentSlug }, search };
}
export function listingQueryString(search: CategorySearch & { q?: string | undefined; categoria?: string | undefined }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) if (value !== undefined && value !== '' && !(key === 'pagina' && value === 1)) params.set(key, String(value));
  return params.size ? `?${params}` : '';
}

/** A type's own page when it has one; otherwise its department page with that type chosen. */
export function typeLinkHref(departmentSlug: string, department: string, type: { type: string; page: boolean }) {
  return type.page ? `/categoria/${departmentSlug}/${typeSlug(type.type)}` : `/categoria/${departmentSlug}?tipo=${formatTypeParam([{ department, type: type.type }], department)}`;
}
