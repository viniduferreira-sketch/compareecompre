import { describe, it, expect } from 'vitest';
import { RELATED_CONFIG, chooseCategoryBlock, relatedWithPhotos, selectRelated, similarScreen, titleFeatures, type RelatedHit } from './related-products';
const current: RelatedHit = { objectID: 'current', title: 'Atual', price: 100, categoryName: 'Casa', group_key: 'same' };
const hit = (id: string, extra: Partial<RelatedHit> = {}): RelatedHit => ({ ...current, objectID: id, group_key: id, imageUrl: `https://shop.example/${id}.jpg`, ...extra });
describe('related product rules', () => {
  it('shows fewer cards rather than filling recommendations with missing or placeholder photos', () => {
    const choices = [hit('none', { imageUrl: null }), hit('placeholder', { imageUrl: 'https://shop.example/noimage.gif' }), hit('generic', { image_missing: true }), hit('ok')];
    expect(selectRelated(choices, current, { limit: 8 }).map(h => h.objectID)).toEqual(['ok']);
  });
  it('removes failed or tiny photos reported by the image and hides an empty block', () => {
    const choices = [hit('broken'), hit('tiny'), hit('ok')];
    expect(relatedWithPhotos(choices, new Set(['broken', 'tiny'])).map(h => h.objectID)).toEqual(['ok']);
    expect(relatedWithPhotos(choices, new Set(['broken', 'tiny', 'ok']))).toEqual([]);
    expect(chooseCategoryBlock([], []).hits).toEqual([]);
  });
  it('compares graphics cards only with graphics cards, not RAM or computers', () => {
    const gpu = hit('gpu', {title:'Placa de Vídeo RTX 5060',categoryName:'Eletrônicos'});
    const choices = [hit('ram',{title:'Memória RAM DDR5',categoryName:'Eletrônicos'}),hit('pc',{title:'PC Gamer com Placa de Vídeo RTX 5060',categoryName:'Eletrônicos'}),hit('gpu2',{title:'Placa de Vídeo Radeon RX 7600',categoryName:'Eletrônicos'})];
    expect(selectRelated(choices,gpu,{limit:4,sameType:true}).map(h=>h.objectID)).toEqual(['gpu2']);
  });
  it('hides alternatives when the type is unknown', () => {
    expect(selectRelated([hit('ok')], current, {limit:4,sameType:true})).toEqual([]);
  });
  it('does not compare different generic accessories', () => {
    expect(selectRelated([hit('cable',{title:'Cabo HDMI'})],hit('case',{title:'Capa para tablet'}),{limit:4,sameType:true})).toEqual([]);
  });
  it('excludes the current product and same group_key variants', () => { expect(selectRelated([current, hit('variant', { group_key: 'same' }), hit('ok')], current, { limit: 4 }).map(h => h.objectID)).toEqual(['ok']); });
  it('keeps only the same category', () => { expect(selectRelated([hit('wrong', { categoryName: 'Moda' }), hit('ok')], current, { limit: 4 }).map(h => h.objectID)).toEqual(['ok']); });
  it('accepts the inclusive 70% to 130% price range', () => { expect(selectRelated([hit('low', { price: 69 }), hit('70', { price: 70 }), hit('130', { price: 130 }), hit('high', { price: 131 })], current, { limit: 4, min: 70, max: 130 }).map(h => h.price)).toEqual([70,130]); });
  it('orders by popularity and allows at most two of a normalized brand', () => { expect(selectRelated([hit('a', { brand: 'Nike', popularity_score: 70 }), hit('b', { brand: ' NIKE ', popularity_score: 100 }), hit('c', { brand: 'nike', popularity_score: 90 }), hit('d', { brand: 'Adidas', popularity_score: 80 })], current, { limit: 4, brandLimit: 2 }).map(h => h.objectID)).toEqual(['b','c','d']); });
  it('does not repeat alternatives in the category block', () => { expect(selectRelated([hit('a'), hit('b')], current, { limit: 8, exclude: ['a'] }).map(h => h.objectID)).toEqual(['b']); });
  it('excludes other representatives of an alternative group in the category block', () => { expect(selectRelated([hit('a', {group_key:'alternative'}), hit('b')], current, {limit:8,excludeGroups:['alternative']}).map(h=>h.objectID)).toEqual(['b']); });
  it('rejects unavailable, rejected, hidden and price-review pending offers', () => { expect(selectRelated([hit('a',{status:'unavailable'}),hit('b',{quality_status:'rejected'}),hit('c',{site_hidden:true}),hit('d',{price_review_status:'pending'}),hit('e')], current, {limit:8}).map(h=>h.objectID)).toEqual(['e']); });
  it('limits alternatives to 60% to 150% of the current price', () => {
    expect(RELATED_CONFIG.alternativePriceRange).toEqual([0.6, 1.5]);
    const [lower, upper] = RELATED_CONFIG.alternativePriceRange;
    expect(selectRelated([hit('59', { price: 59 }), hit('60', { price: 60 }), hit('150', { price: 150 }), hit('151', { price: 151 })], current, { limit: 4, min: 100 * lower, max: 100 * upper }).map(h => h.price)).toEqual([60,150]);
  });
  it('prefers brands different from the current product and from each other, then fills with the rest', () => {
    const phone = hit('phone', { brand: 'Apple' });
    const picked = selectRelated([hit('a1', { brand: 'Apple', popularity_score: 100 }), hit('a2', { brand: 'Apple', popularity_score: 95 }), hit('s1', { brand: 'Samsung', popularity_score: 50 }), hit('s2', { brand: 'Samsung', popularity_score: 45 }), hit('m1', { brand: 'Motorola', popularity_score: 10 })], phone, { limit: 4, preferOtherBrands: true });
    expect(picked.map(h => h.objectID)).toEqual(['s1', 'm1', 'a1', 'a2']);
  });
  it('shows what exists when fewer than three alternatives qualify', () => {
    expect(selectRelated([hit('only', { price: 120 })], current, { limit: 4, min: 60, max: 150, preferOtherBrands: true }).map(h => h.objectID)).toEqual(['only']);
  });
  it('reads main characteristics from the title', () => {
    expect(titleFeatures('iPhone 16 Apple 128GB, Câmera Dupla de 48MP, Tela 6.1", Branco')).toEqual(['128GB', 'Tela 6,1"']);
    expect(titleFeatures('Smart TV Samsung 50 Polegadas 4K UHD Crystal')).toEqual(['50 polegadas', '4K']);
    expect(titleFeatures('Smartphone Motorola Moto G85 5G 256GB 8GB RAM Tela 6,67"')).toEqual(['256GB', '8GB', 'Tela 6,67"']);
    expect(titleFeatures('Camiseta Básica Algodão')).toEqual([]);
  });
  it('does not offer watches from a phone category as phone alternatives', () => {
    const iphone = hit('iphone', { title: 'iPhone 16 Apple 128GB', categoryName: 'Celulares', merchant_category: 'Celular & Smartphone > Smartphones > iPhone > IPhone 16' });
    const watch = hit('watch', { title: 'Apple Watch Series 11 GPS + Cellular', categoryName: 'Celulares', merchant_category: 'Celular & Smartphone > Wearables > Apple > Apple Watch' });
    const galaxy = hit('galaxy', { title: 'Smartphone Samsung Galaxy S23 256gb', categoryName: 'Celulares', category: 'MLB1055' });
    expect(selectRelated([watch, galaxy], iphone, { limit: 4, sameType: true }).map(h => h.objectID)).toEqual(['galaxy']);
  });
  it('offers TVs from any store and category, preferring a similar screen and other brands', () => {
    const lg = hit('lg50', { title: 'Smart TV LG NANO UHD AI 4K NU850 50 polegadas 2026 - 50NU850BPSA', brand: 'LG', categoryName: 'Eletrônicos', category: 'Televisions' });
    const choices = [
      hit('same-model', { title: 'LG Smart TV NANO UHD AI 4K NU850 50 polegadas 2026 - 50NU850BPSA', categoryName: null, category: null, popularity_score: 100 }),
      hit('lg65', { title: 'Smart TV LG UHD 65 polegadas', brand: 'LG', categoryName: null, category: null, popularity_score: 90 }),
      hit('lg55', { title: 'Smart TV LG QNED 55 polegadas', brand: 'LG', categoryName: null, category: null, popularity_score: 80 }),
      hit('samsung50', { title: 'Smart TV Samsung 50" Crystal UHD 4K', brand: 'Samsung', categoryName: 'Eletrônicos', category: 'MLB1002', popularity_score: 10 }),
      hit('ssd', { title: 'SSD Kingston 1TB', brand: 'Kingston', categoryName: 'Eletrônicos', popularity_score: 99 }),
    ];
    expect(selectRelated(choices, lg, { limit: 4, sameType: true, preferOtherBrands: true, preferSimilarScreen: true }).map(h => h.objectID)).toEqual(['samsung50', 'lg55', 'lg65']);
  });
  it('treats screens within about 15% as similar', () => {
    expect(similarScreen(50, 43)).toBe(true);
    expect(similarScreen(50, 55)).toBe(true);
    expect(similarScreen(50, 65)).toBe(false);
    expect(similarScreen(null, 65)).toBe(true);
  });
  it('limits the "Mais em" block to 50% to 200% of the current price', () => {
    expect(RELATED_CONFIG.categoryPriceRange).toEqual([0.5, 2]);
    const [lower, upper] = RELATED_CONFIG.categoryPriceRange;
    expect(selectRelated([hit('49', { price: 49 }), hit('50', { price: 50 }), hit('200', { price: 200 }), hit('201', { price: 201 })], current, { limit: 8, min: 100 * lower, max: 100 * upper, preferOtherBrands: true }).map(h => h.price)).toEqual([50, 200]);
  });
  it('shows the same-type products that exist when fewer than four qualify and the category has none', () => {
    const tvs = [hit('tv1'), hit('tv2')];
    expect(chooseCategoryBlock(tvs, [])).toEqual({ sameType: true, hits: tvs });
    expect(chooseCategoryBlock([hit('a'), hit('b'), hit('c'), hit('d')], [hit('x')]).sameType).toBe(true);
  });
  it('recognizes singular "Celular" titles as phones in the "Mais em" block', () => {
    const iphone = hit('iphone', { title: 'iPhone 16 Apple 128GB', categoryName: 'Celulares', merchant_category: 'Celular & Smartphone > Smartphones > iPhone' });
    const realme = hit('realme', { title: 'Celular Realme 16 Pro Plus 5g 12gb 512gb', brand: 'Realme', categoryName: 'Celulares', category: 'MLB1055' });
    expect(selectRelated([realme], iphone, { limit: 8, sameType: true, singularPlurals: true }).map(h => h.objectID)).toEqual(['realme']);
    expect(selectRelated([realme], iphone, { limit: 8, sameType: true }).map(h => h.objectID)).toEqual([]);
  });
});
