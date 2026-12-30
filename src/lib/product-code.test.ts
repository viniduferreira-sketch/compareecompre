import { describe, expect, it } from 'vitest';
import { couponCode, couponIdFromCode, isPublicProductId, objectIdFromCode, outboundPath, productCode, productNetwork, productSlug, publicProductId, resolveProductId, toObjectId } from './product-code';
import { internalCatalogRequests, publicCatalogResults, publicHit } from './public-catalog';

describe('public product addresses', () => {
  it('round-trips Awin and Mercado Livre IDs through a 12-character code', () => {
    for (const id of ['awin-30511-46828802580', 'awin-1-1', 'awin-999999-1099511627775', 'MLB19602360']) {
      const code = productCode(id);
      expect(code).toMatch(/^[0-9a-z]{12}$/);
      expect(objectIdFromCode(code)).toBe(id);
    }
  });
  it('keeps IDs that do not fit the short code reversible, without the network name', () => {
    for (const id of ['awin-30511-ABC-123', 'awin-1234567890-5']) {
      const code = productCode(id);
      expect(code).not.toMatch(/awin/);
      expect(objectIdFromCode(code)).toBe(id);
    }
  });
  it('never maps leading-zero IDs onto another product', () => {
    expect(objectIdFromCode(productCode('awin-12-007'))).toBe('awin-12-007');
  });
  it('builds /produto/<name>-<code> and reads it back, ignoring the name', () => {
    const id = publicProductId('awin-30511-46828802580', 'Smart TV LG 50" 4K – Promoção!');
    expect(id).toMatch(/^smart-tv-lg-50-4k-promocao-[0-9a-z]{12}$/);
    expect(id).not.toContain('awin');
    expect(resolveProductId(id)).toEqual({ objectID: 'awin-30511-46828802580', legacy: false });
    expect(resolveProductId(`outro-nome-${productCode('awin-30511-46828802580')}`)?.objectID).toBe('awin-30511-46828802580');
    expect(publicProductId(id)).toBe(id);
    expect(isPublicProductId(id)).toBe(true);
  });
  it('still understands old internal addresses (for the 301)', () => {
    expect(resolveProductId('awin-30511-46828802580')).toEqual({ objectID: 'awin-30511-46828802580', legacy: true });
    expect(resolveProductId('MLB19602360')).toEqual({ objectID: 'MLB19602360', legacy: true });
    expect(resolveProductId('nao-existe')).toBeNull();
    expect(toObjectId('nao-existe')).toBe('nao-existe');
  });
  it('points "Ir à loja" to the site\'s own route and works out the network on the server', () => {
    expect(outboundPath('awin-30511-46828802580')).toBe(`/ir/${productCode('awin-30511-46828802580')}`);
    expect(outboundPath(publicProductId('MLB19602360', 'Celular'))).toBe(`/ir/${productCode('MLB19602360')}`);
    expect(productNetwork('awin-1-2')).toBe('awin');
    expect(productNetwork('MLB123')).toBe('mercadolivre');
  });
  it('limits the readable name to about 70 characters at a word boundary', () => {
    expect(productSlug('a'.repeat(10) + ' ' + 'b'.repeat(70)).length).toBeLessThanOrEqual(70);
    expect(productSlug('Ação & Reação')).toBe('acao-reacao');
  });
  it('hides coupon IDs too', () => {
    const code = couponCode('awin-promo-123');
    expect(code).not.toContain('awin');
    expect(couponIdFromCode(code)).toBe('awin-promo-123');
  });
});

describe('public catalogue boundary', () => {
  const hit = {
    objectID: 'awin-30511-46828802580', title: 'Fone JBL', source: 'awin', affiliateUrl: 'https://www.awin1.com/pclick.php?p=1',
    aw_deep_link: 'https://www.awin1.com/x', merchant_id: '30511', group_key: 'awin|30511|fone', store: 'Loja X', price: 10,
  };
  it('removes the network, its links and IDs from every hit', () => {
    const out = publicHit(hit) as Record<string, unknown>;
    expect(JSON.stringify(out)).not.toMatch(/awin|lomadee|mercadolivre/i);
    expect(out['affiliateUrl']).toBe(`/ir/${productCode(hit.objectID)}`);
    expect(out['store']).toBe('Loja X');
    expect(out['group_key']).toBe((publicHit({ ...hit, objectID: 'awin-30511-1' }) as Record<string, unknown>)['group_key']);
  });
  it('drops the source facet and translates public IDs in filters', () => {
    const [result] = publicCatalogResults([{ hits: [hit], nbHits: 1, page: 0, nbPages: 1, hitsPerPage: 1, facets: { source: { awin: 1 }, store: { 'Loja X': 1 } } }]);
    expect(result?.facets).toEqual({ store: { 'Loja X': 1 } });
    const [request] = internalCatalogRequests([{ where: { not: { f: 'objectID', v: publicProductId(hit.objectID, hit.title) } } }]);
    expect(request?.where).toEqual({ not: { f: 'objectID', v: hit.objectID } });
  });
});
