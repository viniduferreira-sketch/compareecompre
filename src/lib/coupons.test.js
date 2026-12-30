import { describe, expect, it } from "vitest";
import { activeCouponDates } from "./coupons";

const now = "2026-11-05T21:25:00Z";
describe("cupons reais", () => {
  it("não publica cupom expirado", () => { expect(activeCouponDates(null, now, Date.parse(now))).toBe(false); });
  it("não publica cupom futuro", () => { expect(activeCouponDates("2026-11-06T20:00:00Z", null, Date.parse(now))).toBe(false); });
});
