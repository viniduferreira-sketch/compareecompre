import { describe, expect, it } from 'vitest';
import { listedFilter, photoFilter } from './listing-fields';
import { selectCatalog } from './catalog-pages';
import type { RelatedHit } from './related-products';

describe('stores without image authorization', () => {
  it('lists their products without a photo while other stores still need one', () => {
    expect(photoFilter([])).toBe('NOT image_missing:true');
    expect(photoFilter(['Fastshop BR'])).toBe('(NOT image_missing:true OR store:"Fastshop BR")');
    expect(listedFilter(false, 0, ['Fastshop BR'])).toBe('(NOT image_missing:true OR store:"Fastshop BR")');
  });
  it('keeps a photo-less Fast Shop card on the store page only while its images are blocked', () => {
    const hit = { objectID: 'a', title: 'Geladeira', price: 2000, imageUrl: 'https://images2.productserve.com/noimage.gif', store: 'Fastshop BR' } as RelatedHit;
    expect(selectCatalog([hit], false, ['Fastshop BR'])).toHaveLength(1);
    expect(selectCatalog([hit], false, [])).toHaveLength(0);
  });
});
