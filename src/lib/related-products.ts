import type { Offer } from './search-offers.functions';
import { storefrontIdentity, type StorefrontRecord } from './storefront-record';
import { classifyStoreProduct } from './store-product-filters';
import { validProductImage } from './rail-products';

export type RelatedHit = StorefrontRecord & {
  objectID: string; title: string; grouped_title?: string | null; price: number; imageUrl?: string | null;
  originalPrice?: number | null; discountPercent?: number | null; freeShipping?: boolean;
  categoryName?: string | null; category?: string | null; department?: string | null; group_key?: string | null;
  productType?: string | null; audience?: string[] | null;
  merchant_category?: string | null; category_name?: string | null; product_type?: string | null;
  category_path?: string | null; merchant_category_path?: string | null;
  brand?: string | null; popularity_score?: number; status?: string; quality_status?: string;
  site_hidden?: boolean; price_review_status?: string; last_synced_at?: string; image_missing?: boolean;
};
export const RELATED_CONFIG = { alternativeCount: 4, categoryCount: 8, maxPerBrand: 2, alternativePriceRange: [0.6, 1.5], categoryPriceRange: [0.5, 2], categoryMinimum: 4 } as const;
export const SEARCH_VISIBILITY = 'price > 0 AND NOT quality_status:"rejected" AND NOT site_hidden:true AND NOT price_review_status:"pending"';
export const RELATED_VISIBILITY = `${SEARCH_VISIBILITY} AND NOT status:"unavailable"`;
const normalize = (text: string) => text.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Recommendations never fill empty slots with missing photos, including image-blocked stores. */
export function relatedWithPhotos(hits: RelatedHit[], failed: ReadonlySet<string> = new Set()) {
  return hits.filter(hit => !hit.image_missing && validProductImage(hit.imageUrl) && !failed.has(hit.objectID));
}

export function alternativeProductType(hit: RelatedHit, options: { singularPlurals?: boolean } = {}) {
  const type = classifyStoreProduct(hit, options).productType;
  // These catch-all families do not prove that two products are the same type.
  return type && !['Acessórios', 'Brinquedos'].includes(type) ? type : null;
}

const pathSegments = (hit: RelatedHit) => {
  const path = [hit.merchant_category_path, hit.category_path, hit.merchant_category, hit.category].find(value => value?.includes('>'));
  return path ? path.split('>').map(segment => normalize(segment)) : [];
};
/** When two products share the same store taxonomy root, they must also share its second level (Smartphones vs Wearables). */
export function sameSubcategory(a: RelatedHit, b: RelatedHit) {
  const [rootA, subA] = pathSegments(a), [rootB, subB] = pathSegments(b);
  if (!rootA || !rootB || rootA !== rootB || !subA || !subB) return true;
  return subA === subB;
}

/** Search words that find a product type in titles across stores (types are not an index attribute). */
const TYPE_SEARCH_TERMS: Record<string, string> = {
  Televisores: 'tv', Celulares: 'smartphone', Notebooks: 'notebook', Monitores: 'monitor', Tablets: 'tablet',
  'Fones de ouvido': 'fone', 'Placas de vídeo': 'placa de video', SSDs: 'ssd', 'Memórias RAM': 'memoria ram',
  Teclados: 'teclado', Mouses: 'mouse', Roteadores: 'roteador', Ventiladores: 'ventilador', 'Air fryers': 'air fryer',
  Liquidificadores: 'liquidificador', Cafeteiras: 'cafeteira', Computadores: 'computador', 'Tênis': 'tenis',
  Camisetas: 'camiseta', 'Calças': 'calca', Jaquetas: 'jaqueta', Moletons: 'moletom', 'Shorts e bermudas': 'shorts',
};
export function typeSearchTerm(type: string) {
  return TYPE_SEARCH_TERMS[type] ?? normalize(type);
}

/** Screen size in inches written in the title (6,1", 50 polegadas), or null. */
export function titleScreenInches(title: string) {
  const match = /(?<![\w.,])(\d{1,3}(?:[.,]\d{1,2})?)\s?(?:"|”|''|polegadas\b|pol\b)/i.exec(title);
  return match ? Number(match[1]!.replace(',', '.')) : null;
}
/** Similar screen: within about 15% of the current size (50" accepts 43" to 55", not 65"). */
export function similarScreen(current: number | null, other: number | null) {
  if (current == null) return true;
  if (other == null) return false;
  const ratio = other / current;
  return ratio >= 0.85 && ratio <= 1.18;
}
/** Long letter+digit model codes (50NU850BPSA); a shared one means the same model listed again. */
const modelCodes = (title: string) => new Set(title.toUpperCase().match(/\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{8,}\b/g) ?? []);

export function selectRelated(hits: RelatedHit[], current: RelatedHit, options: { limit: number; brandLimit?: number; min?: number; max?: number; exclude?: string[]; excludeGroups?: string[]; sameType?: boolean; singularPlurals?: boolean; preferOtherBrands?: boolean; preferSimilarScreen?: boolean }) {
  const typeOptions = { singularPlurals: options.singularPlurals ?? false };
  const currentType = options.sameType ? alternativeProductType(current, typeOptions) : null;
  if (options.sameType && !currentType) return [];
  const seen = new Set([current.objectID, ...(options.exclude ?? [])]);
  const groups = new Set([...(current.group_key ? [current.group_key] : []), ...(options.excludeGroups ?? [])]);
  const currentModels = options.sameType ? modelCodes(current.title) : new Set<string>();
  const brands = new Map<string, number>();
  const result: RelatedHit[] = [];
  const eligible = relatedWithPhotos(hits).sort((a,b) => (b.popularity_score ?? 0) - (a.popularity_score ?? 0)).filter(hit => {
    // Same type means the same kind of product from any store, even when the store files it in another site category.
    if (options.sameType) {
      if (alternativeProductType(hit, typeOptions) !== currentType || !sameSubcategory(hit, current)) return false;
      if ([...modelCodes(hit.title)].some(code => currentModels.has(code))) return false;
    } else if ((hit.categoryName ?? hit.category) !== (current.categoryName ?? current.category)) return false;
    if (!Number.isFinite(hit.price) || hit.price <= 0 || hit.status === 'unavailable' || hit.quality_status === 'rejected' || hit.site_hidden || hit.price_review_status === 'pending') return false;
    return hit.price >= (options.min ?? 0) && hit.price <= (options.max ?? Infinity);
  });
  const take = (hit: RelatedHit) => {
    if (result.length >= options.limit || seen.has(hit.objectID) || (hit.group_key && groups.has(hit.group_key))) return;
    const brand = normalize(hit.brand ?? '');
    if (brand && options.brandLimit && (brands.get(brand) ?? 0) >= options.brandLimit) return;
    result.push(hit); seen.add(hit.objectID);
    if (hit.group_key) groups.add(hit.group_key);
    if (brand) brands.set(brand, (brands.get(brand) ?? 0) + 1);
  };
  const currentBrand = normalize(current.brand ?? '');
  const currentScreen = options.preferSimilarScreen ? titleScreenInches(current.title) : null;
  const newOtherBrand = (hit: RelatedHit) => { const brand = normalize(hit.brand ?? ''); return Boolean(brand) && brand !== currentBrand && !brands.has(brand); };
  const screenFits = (hit: RelatedHit) => similarScreen(currentScreen, titleScreenInches(hit.title));
  // Preference order: other brand with a similar screen, similar screen, other brand, then the most popular remaining.
  if (options.preferOtherBrands) for (const hit of eligible) if (screenFits(hit) && newOtherBrand(hit)) take(hit);
  if (options.preferSimilarScreen) for (const hit of eligible) if (screenFits(hit)) take(hit);
  if (options.preferOtherBrands) for (const hit of eligible) if (newOtherBrand(hit)) take(hit);
  for (const hit of eligible) take(hit);
  return result;
}

/** Main characteristics written in the title (storage, screen size, resolution...), at most three, in a fixed order. */
export function titleFeatures(title: string): string[] {
  const features: string[] = [];
  const add = (value: string | null) => { if (value && !features.some(f => f.toLowerCase() === value.toLowerCase())) features.push(value); };
  for (const match of title.matchAll(/(?<![\w.,])(\d{1,4})\s?(GB|TB)\b/gi)) add(`${match[1]}${match[2]!.toUpperCase()}`);
  const screen = /(?<![\w.,])(\d{1,3}(?:[.,]\d{1,2})?)\s?(?:"|”|''|polegadas\b|pol\b)/i.exec(title); // same pattern as titleScreenInches
  if (screen) {
    const size = screen[1]!.replace('.', ',');
    add(Number(screen[1]!.replace(',', '.')) < 20 ? `Tela ${size}"` : `${size} polegadas`);
  }
  const resolution = /\b(8K|4K|Full HD|UHD|QLED|OLED)\b/i.exec(title);
  if (resolution) add(resolution[1]!.toUpperCase() === 'FULL HD' ? 'Full HD' : resolution[1]!.toUpperCase());
  if (/\b5G\b/i.test(title)) add('5G');
  const battery = /(?<![\w.,])(\d{3,5})\s?mAh\b/i.exec(title);
  if (battery) add(`${battery[1]} mAh`);
  const power = /(?<![\w.,])(\d{2,5})\s?W\b/.exec(title);
  if (power) add(`${power[1]}W`);
  const volume = /(?<![\w.,])(\d{1,3}(?:[.,]\d)?)\s?(?:L|litros)\b/.exec(title);
  if (volume) add(`${volume[1]!.replace('.', ',')}L`);
  return features.slice(0, 3);
}

/** "Mais em ..." block: same-type products when at least the minimum qualify, else the site category; with fewer, whatever exists. */
export function chooseCategoryBlock(sameType: RelatedHit[], category: RelatedHit[]) {
  const minimum = RELATED_CONFIG.categoryMinimum;
  if (sameType.length >= minimum) return { sameType: true, hits: sameType };
  if (category.length >= minimum || category.length > sameType.length) return { sameType: false, hits: category };
  return { sameType: true, hits: sameType };
}

export function relatedOffer(hit: RelatedHit): Offer {
  return { id: hit.objectID, title: hit.grouped_title || hit.title, price: hit.price, imageUrl: hit.imageUrl ?? null,
    ...storefrontIdentity(hit), originalPrice: hit.originalPrice ?? null, discountPercent: hit.discountPercent ?? null,
    freeShipping: hit.freeShipping ?? false, category: hit.categoryName ?? hit.category ?? null, department: hit.department ?? null,
    sellerCount: 0, source: hit.source, status: hit.status, last_synced_at: hit.last_synced_at };
}