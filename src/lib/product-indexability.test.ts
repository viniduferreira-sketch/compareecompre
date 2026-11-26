import { describe, expect, it } from 'vitest';
import { hasRealPriceHistory, productIndexability } from './product-indexability';
const now = Date.parse('2026-11-13T04:12:00Z');
const qa = [{source:'mercado_livre', pergunta:'Tem garantia?', data:'2026-11-01'}];
describe('product indexing policy', () => {
  it('shows history only on two different real observation dates', () => {
    expect(hasRealPriceHistory([{date:'2026-11-13T01:00:00Z',price:50},{date:'2026-11-13T02:00:00Z',price:40}])).toBe(false);
    expect(hasRealPriceHistory([{date:'2026-11-13',price:50},{date:'2026-11-14',price:40}])).toBe(true);
  });
  it('active fresh products are indexable by default', () => {
    expect(productIndexability({status:'active',inStock:true,last_synced_at:'2026-11-12T00:00:00Z'},now).indexable).toBe(true);
  });
  it('manual true enables an eligible product; false keeps it noindex', () => {
    expect(productIndexability({status:'active'},now,true).indexable).toBe(true);
    expect(productIndexability({status:'active'},now,false).indexable).toBe(false);
  });
  it('an importer-provided flag never overrides a manual opt-out', () => {
    expect(productIndexability({permitir_index:true,qa},now,false).indexable).toBe(false);
  });
  it('unavailable or out of stock overrides own content', () => {
    expect(productIndexability({qa,status:'unavailable'},now,true).indexable).toBe(false);
    expect(productIndexability({inStock:false},now,true).indexable).toBe(false);
    expect(productIndexability({qa,inStock:false},now).unavailable).toBe(true);
  });
  it('expires strictly after seven days and restores when synced', () => {
    expect(productIndexability({qa,last_synced_at:'2026-11-06T04:12:00Z'},now,true).indexable).toBe(true);
    expect(productIndexability({qa,last_synced_at:'2026-11-06T04:11:59Z'},now,true).indexable).toBe(false);
    expect(productIndexability({qa,last_synced_at:'2026-11-13T04:12:00Z'},now,true).indexable).toBe(true);
  });
  it('does not invent freshness for missing legacy dates', () => {
    expect(productIndexability({qa},now).stale).toBe(false);
  });
  it('retains prior public visibility protections', () => {
    for(const field of [{site_hidden:true},{quality_status:'rejected'},{price_review_status:'pending'},{medicine:true}])
      expect(productIndexability({qa,...field},now,true).indexable).toBe(false);
  });
});