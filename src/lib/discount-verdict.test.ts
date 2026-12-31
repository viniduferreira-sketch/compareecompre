import { describe, expect, it } from 'vitest';
import { discountVerdict } from './price-history-stats';

const days = (prices: number[]) => prices.map((price, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}T12:00:00Z`, price }));

describe('Desconto real seal', () => {
  it('marks a real discount when today is clearly below our average', () => {
    expect(discountVerdict(days([100, 100, 100, 100, 100, 100, 100, 100]), 90)?.kind).toBe('real');
  });
  it('flags an inflated "de" price that never appeared in our history', () => {
    expect(discountVerdict(days([100, 101, 99, 100, 100, 102, 100]), 100, 160)?.kind).toBe('inflated');
  });
  it('says nothing with little history or an ordinary price', () => {
    expect(discountVerdict(days([100, 100, 100]), 80)).toBeNull();
    expect(discountVerdict(days([100, 100, 100, 100, 100, 100, 100]), 99, 105)).toBeNull();
  });
});
