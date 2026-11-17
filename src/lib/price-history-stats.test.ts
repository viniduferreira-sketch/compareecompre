import { describe, expect, it } from "vitest";
import { averageComparisonText, priceAxisDomain, priceHistoryStats } from "./price-history-stats";

describe("priceHistoryStats", () => {
  it("hides the summary with prices on fewer than 3 different days", () => {
    expect(priceHistoryStats([
      { date: "2026-11-01T10:00:00Z", price: 100 },
      { date: "2026-11-01T18:00:00Z", price: 90 },
      { date: "2026-11-02T10:00:00Z", price: 80 },
    ], 80)).toBeNull();
  });

  it("shows lowest, highest and average with 3 different days", () => {
    const stats = priceHistoryStats([
      { date: "2026-11-01T10:00:00Z", price: 100 },
      { date: "2026-11-02T10:00:00Z", price: 120 },
      { date: "2026-11-03T10:00:00Z", price: 80 },
    ], 88);
    expect(stats).toMatchObject({ min: 80, max: 120, average: 100, days: 3, diffPercent: -12 });
  });

  it("uses the last price of each day", () => {
    const stats = priceHistoryStats([
      { date: "2026-11-01T08:00:00Z", price: 500 },
      { date: "2026-11-01T20:00:00Z", price: 100 },
      { date: "2026-11-02T10:00:00Z", price: 100 },
      { date: "2026-11-03T10:00:00Z", price: 100 },
    ], 100);
    expect(stats?.max).toBe(100);
  });
});

describe("averageComparisonText", () => {
  it("states below, above and equal", () => {
    expect(averageComparisonText(-12)).toBe("Preço atual 12% abaixo da média registrada");
    expect(averageComparisonText(5)).toBe("Preço atual 5% acima da média registrada");
    expect(averageComparisonText(0)).toBe("Preço atual igual à média registrada");
  });
});

describe("priceAxisDomain", () => {
  it("starts near the lowest price, not at zero", () => {
    const [low, high] = priceAxisDomain([1000, 1200]);
    expect(low).toBe(980);
    expect(high).toBe(1220);
  });
});
