import type { Offer } from './search-offers.functions';
import { storefrontIdentity, type StorefrontRecord } from './storefront-record';
import { classifyStoreProduct } from './store-product-filters';

export type RelatedHit = StorefrontRecord & {
  objectID: string; title: string; grouped_title?: string | null; price: number; imageUrl?: string | null;
  originalPrice?: number | null; discountPercent?: number | null; freeShipping?: boolean;
  categoryName?: string | null; category?: string | null; group_key?: string | null;
  productType?: string | null; audience?: string[] | null;
  merchant_category?: string | null; category_name?: string | null; product_type?: string | null;
  category_path?: string | null; merchant_category_path?: string | null;
  brand?: string | null; popularity_score?: number; status?: string; quality_status?: string;
  site_hidden?: boolean; price_review_status?: string; last_synced_at?: string;
};
export const RELATED_CONFIG = { alternativeCount: 4, categoryCount: 8, maxPerBrand: 2, alternativePriceRange: [0.6, 1.5] } as const;
export const RELATED_VISIBILITY = 'price > 0 AND NOT status:"unavailable" AND NOT quality_status:"rejected" AND NOT site_hidden:true AND NOT price_review_status:"pending"';
const normalize = (text: string) => text.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function alternativeProductType(hit: RelatedHit) {
  const type = classifyStoreProduct(hit).productType;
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

export function selectRelated(hits: RelatedHit[], current: RelatedHit, options: { limit: number; brandLimit?: number; min?: number; max?: number; exclude?: string[]; excludeGroups?: string[]; sameType?: boolean; preferOtherBrands?: boolean }) {
  const currentType = options.sameType ? alternativeProductType(current) : null;
  if (options.sameType && !currentType) return [];
  const seen = new Set([current.objectID, ...(options.exclude ?? [])]);
  const groups = new Set([...(current.group_key ? [current.group_key] : []), ...(options.excludeGroups ?? [])]);
  const brands = new Map<string, number>();
  const result: RelatedHit[] = [];
  const eligible = [...hits].sort((a,b) => (b.popularity_score ?? 0) - (a.popularity_score ?? 0)).filter(hit => {
    if ((hit.categoryName ?? hit.category) !== (current.categoryName ?? current.category)) return false;
    if (options.sameType && (alternativeProductType(hit) !== currentType || !sameSubcategory(hit, current))) return false;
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
  if (options.preferOtherBrands) {
    // First one product per brand other than the current product's brand, then fill with the most popular remaining.
    const currentBrand = normalize(current.brand ?? '');
    for (const hit of eligible) {
      const brand = normalize(hit.brand ?? '');
      if (brand && brand !== currentBrand && !brands.has(brand)) take(hit);
    }
  }
  for (const hit of eligible) take(hit);
  return result;
}

/** Main characteristics written in the title (storage, screen size, resolution...), at most three, in a fixed order. */
export function titleFeatures(title: string): string[] {
  const features: string[] = [];
  const add = (value: string | null) => { if (value && !features.some(f => f.toLowerCase() === value.toLowerCase())) features.push(value); };
  for (const match of title.matchAll(/(?<![\w.,])(\d{1,4})\s?(GB|TB)\b/gi)) add(`${match[1]}${match[2]!.toUpperCase()}`);
  const screen = /(?<![\w.,])(\d{1,3}(?:[.,]\d{1,2})?)\s?(?:"|”|''|polegadas\b|pol\b)/i.exec(title);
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

export function relatedOffer(hit: RelatedHit): Offer {
  return { id: hit.objectID, title: hit.grouped_title || hit.title, price: hit.price, imageUrl: hit.imageUrl ?? null,
    ...storefrontIdentity(hit), originalPrice: hit.originalPrice ?? null, discountPercent: hit.discountPercent ?? null,
    freeShipping: hit.freeShipping ?? false, category: hit.categoryName ?? hit.category ?? null,
    sellerCount: 0, source: hit.source, status: hit.status, last_synced_at: hit.last_synced_at };
}