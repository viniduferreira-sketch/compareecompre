import { describe, expect, it } from 'vitest';
import { blockedNote, blockedUntil, isListingBlock, ML_BLOCK_WAIT_HOURS } from './ml-access';

describe('Mercado Livre listing block', () => {
  it('treats only 403 as a policy block', () => {
    expect(isListingBlock(403)).toBe(true);
    for (const status of [200, 404, 429, 500]) expect(isListingBlock(status)).toBe(false);
  });
  it('waits six hours before the next attempt', () => {
    expect(ML_BLOCK_WAIT_HOURS).toBe(6);
    expect(blockedUntil(Date.parse('2026-12-18T00:00:00Z'))).toBe('2026-12-18T06:00:00.000Z');
    expect(blockedNote()).toContain('6 h');
  });
});
