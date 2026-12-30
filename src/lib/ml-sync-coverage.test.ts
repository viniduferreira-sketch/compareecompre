import { describe, expect, it } from 'vitest';
import { ML_SYNC_CRON, ML_SYNC_ROUNDS_PER_DAY, mlCatalogRound, mlSyncRound } from './ml-sync-coverage';

describe('daily Mercado Livre coverage', () => {
  it('uses three rounds at 00h, 08h and 16h Brasília', () => {
    expect(ML_SYNC_ROUNDS_PER_DAY).toBe(3);
    expect(ML_SYNC_CRON).toBe('0 3,11,19 * * *');
    expect([3, 11, 19].map(hour => mlSyncRound(new Date(`2026-11-24T${String(hour).padStart(2, '0')}:00:00Z`)))).toEqual([0, 1, 2]);
  });
  it('checks all 1000 products exactly once without a 200-product truncation', () => {
    const catalog = Array.from({ length: 1000 }, (_, i) => ({ objectID: `MLB${i}`, source: 'mercadolivre' }));
    const groups = [0, 1, 2].map(round => mlCatalogRound(catalog, round));
    expect(groups.map(group => group.length)).toEqual([334, 333, 333]);
    expect(new Set(groups.flat().map(hit => hit.objectID)).size).toBe(1000);
    expect(groups.flat()).toHaveLength(1000);
  });
  it('never includes another partner and preserves input order', () => {
    const records = [{ objectID: 'MLB2', source: 'mercadolivre' }, { objectID: 'AWIN1', source: 'awin' }, { objectID: 'MLB1', source: 'mercadolivre' }];
    expect(mlCatalogRound(records, 0).map(hit => hit.objectID)).toEqual(['MLB1']);
    expect(records.map(hit => hit.objectID)).toEqual(['MLB2', 'AWIN1', 'MLB1']);
  });
  it('rejects an invalid round instead of silently skipping coverage', () => {
    expect(() => mlCatalogRound([], 3)).toThrow('Rodada inválida');
  });
});