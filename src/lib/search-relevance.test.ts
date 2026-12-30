import { describe, expect, it } from 'vitest';
import { ACCESSORY_TYPES, searchRanking } from './search-relevance';

const preferred = (q: string) => { const node = searchRanking(q).prefer; return node && 'v' in node ? node.v : null; };

describe('search ranking hints', () => {
  it('puts the product type the words name first', () => {
    expect(preferred('geladeira')).toBe('Geladeiras e freezers');
    expect(preferred('air fryer')).toBe('Air fryers');
    expect(preferred('xiaomi redmi')).toBe('Celulares');
  });
  it('sends parts and accessories last when the main product was searched', () => {
    const demote = searchRanking('geladeira').demote;
    expect(demote && 'or' in demote ? demote.or.map(node => ('v' in node ? node.v : '')) : []).toEqual([...ACCESSORY_TYPES]);
  });
  it('does not push parts down when the visitor searched a part or accessory', () => {
    expect(preferred('resistencia geladeira')).toBe('Peças de reposição');
    expect(searchRanking('resistencia geladeira').demote).toBeUndefined();
    expect(searchRanking('capa iphone').demote).toBeUndefined();
  });
  it('gives no hints without words', () => {
    expect(searchRanking('  ')).toEqual({});
  });
});
