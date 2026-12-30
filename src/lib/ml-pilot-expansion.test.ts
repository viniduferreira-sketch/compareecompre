import { describe, expect, it } from 'vitest';
import { EXPANSION_CONFIG, EXPANSION_ORDER, cycleOverran, dailyDrop, evaluateBrakes, evaluateGate, nextDailyLimit, pacedCallsPerSecond, type Health } from './ml-pilot-expansion';

const health = (over: Partial<Health> = {}): Health => ({ calls6h: 10_000, rateLimited6h: 0, offersTotal: 1000, offersStale: 0, refreshTotal: 1000, late4h: 0, late6h: 0, withBlock: {}, ...over });
const tripped = (h: Health, drop: ReturnType<typeof dailyDrop> = null) => evaluateBrakes(h, drop).filter(b => b.tripped).map(b => b.key);

describe('rollout order', () => {
  it('follows the requested order, with Moda last', () => {
    expect(EXPANSION_ORDER).toEqual(['Celulares', 'Eletrônicos', 'Casa', 'Games', 'Beleza', 'Esportes', 'Brinquedos', 'Ferramentas e Construção', 'Livros e Papelaria', 'Alimentos e Bebidas', 'Automotivo', 'Moda']);
  });
  it('measures 200, starts with 100 and defaults to 500 a day', () => {
    expect([EXPANSION_CONFIG.gateSample, EXPANSION_CONFIG.trialSize, EXPANSION_CONFIG.defaultDailyLimit]).toEqual([200, 100, 500]);
  });
});

describe('entry gate', () => {
  it('passes at 60% in the catalog and 50% with a green offer', () => { expect(evaluateGate(200, 120, 100).pass).toBe(true); });
  it('fails below 60% in the catalog', () => { expect(evaluateGate(200, 119, 110).pass).toBe(false); });
  it('fails below 50% with a green offer', () => { expect(evaluateGate(200, 150, 99).pass).toBe(false); });
  it('fails without products to measure', () => { expect(evaluateGate(0, 0, 0).pass).toBe(false); });
});

describe('automatic brakes', () => {
  it('trips above 2% of calls answered with 429', () => {
    expect(tripped(health({ rateLimited6h: 200 }))).toEqual([]);
    expect(tripped(health({ rateLimited6h: 201 }))).toEqual(['rate_limited']);
  });
  it('trips above 10% of offers unverified for 24 hours', () => {
    expect(tripped(health({ offersStale: 100 }))).toEqual([]);
    expect(tripped(health({ offersStale: 101 }))).toEqual(['stale_offers']);
  });
  it('trips when the refresh cycle runs more than 4 hours late', () => {
    expect(tripped(health({ late4h: 11 }))).toEqual(['slow_cycle']);
  });
  it('trips on a 20% day-over-day drop in products with offers', () => {
    expect(tripped(health(), dailyDrop({ Celulares: 100, Casa: 100 }, { Celulares: 80, Casa: 80 }, ['Celulares', 'Casa']))).toEqual(['daily_drop']);
    expect(tripped(health(), dailyDrop({ Celulares: 100, Casa: 100 }, { Celulares: 81, Casa: 80 }, ['Celulares', 'Casa']))).toEqual([]);
  });
  it('ignores departments switched off since the last snapshot', () => {
    expect(dailyDrop({ Celulares: 100, Casa: 100 }, { Celulares: 100 }, ['Celulares'])?.share).toBe(0);
  });
});

describe('call budget and pace', () => {
  it('never uses more than 60% of 20 calls per second', () => { expect(pacedCallsPerSecond(20)).toBe(12); });
  it('halves the daily pace when the 6-hour cycle did not finish', () => {
    expect(cycleOverran(health({ late6h: 11 }))).toBe(true);
    expect(nextDailyLimit(500, 500, true)).toBe(250);
    expect(nextDailyLimit(500, 60, true)).toBe(50);
  });
  it('recovers gradually up to the configured limit', () => {
    expect(nextDailyLimit(500, 250, false)).toBe(375);
    expect(nextDailyLimit(500, 450, false)).toBe(500);
  });
});
