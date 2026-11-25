import { describe, expect, it } from 'vitest';
import { verificationAge } from './price-verification';

const now = Date.parse('2026-11-25T04:10:00Z');
describe('elapsed price verification time', () => {
  it('reports three complete hours from the saved timestamp', () => {
    expect(verificationAge('2026-11-25T01:10:00Z', now)).toEqual({ amount: 3, unit: 'hour' });
  });
  it('reports two complete days without rounding up', () => {
    expect(verificationAge('2026-11-23T03:10:00Z', now)).toEqual({ amount: 2, unit: 'day' });
  });
  it('keeps minute precision before an hour and switches at 60 minutes', () => {
    expect(verificationAge('2026-11-25T03:11:00Z', now)).toEqual({ amount: 59, unit: 'minute' });
    expect(verificationAge('2026-11-25T03:10:00Z', now)).toEqual({ amount: 1, unit: 'hour' });
  });
  it('does not fabricate verification for missing, invalid or future dates', () => {
    for (const date of [undefined, null, '', 'invalid', '2026-11-26T04:10:00Z']) {
      expect(verificationAge(date, now)).toBeNull();
    }
  });
});