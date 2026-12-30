import { describe, it, expect, vi } from "vitest";
import { clickContext, outboundClickSchema, recordOutboundClick } from "./outbound-clicks";

const click = { offer_id: "fm7rhidcoy9l", store_name: "Kabum", category: "Eletrônicos", page_type: "produto", placement: "best_offer", referrer_host: "example.com", utm_source: null, utm_medium: null, utm_campaign: null, device: "desktop" };
describe("anonymous outbound clicks", () => {
  it("never takes the partner network from the page (the server works it out)", () => { for (const source of ["mercadolivre", "lomadee", "awin"]) expect(outboundClickSchema.safeParse({ ...click, source }).success).toBe(false); expect(outboundClickSchema.safeParse(click).success).toBe(true); });
  it("rejects personal data fields", () => { for (const field of ["ip", "email", "user_agent", "visitor_id"]) expect(outboundClickSchema.safeParse({ ...click, [field]: "private" }).success).toBe(false); });
  it("accepts the Telegram invitation banner of the product page", () => { expect(outboundClickSchema.parse({ ...click, source: "telegram", store_name: "Telegram", placement: "banner-telegram-produto" }).placement).toBe("banner-telegram-produto"); });
  it("rejects unknown sources", () => { expect(outboundClickSchema.safeParse({ ...click, source: "other" }).success).toBe(false); });
  it("bounds identifiers and merchant names", () => { expect(outboundClickSchema.safeParse({ ...click, offer_id: "a".repeat(261) }).success).toBe(false); expect(outboundClickSchema.safeParse({ ...click, store_name: "a".repeat(101) }).success).toBe(false); });
  it("stores referrer hostname only", () => { expect(clickContext("https://compareecompre.com/?utm_source=telegram", "https://example.com/private?email=user", false).referrer_host).toBe("example.com"); expect(outboundClickSchema.safeParse({ ...click, referrer_host: "https://example.com/private" }).success).toBe(false); });
  it("drops personal-looking UTM values and keeps campaign tokens", () => { expect(clickContext("https://compareecompre.com/?utm_source=telegram&utm_medium=user@example.com&utm_campaign=black_friday", "", true)).toEqual({ referrer_host: null, utm_source: "telegram", utm_medium: null, utm_campaign: "black_friday", utm_content: null, device: "mobile" }); });
  it("keeps the Telegram post id from utm_content", () => { expect(clickContext("https://compareecompre.com/produto/x?utm_source=telegram&utm_content=0b8c6f1e-2f3a-4c5d-9e7f-123456789abc", "", false).utm_content).toBe("0b8c6f1e-2f3a-4c5d-9e7f-123456789abc"); });
  it("accepts blog_card with the article slug and no visitor identifier", () => {
    const parsed = outboundClickSchema.parse({ ...click, page_type: "blog", placement: "blog_card", article_slug: "guia-de-ssds" });
    expect(parsed).toMatchObject({ page_type: "blog", placement: "blog_card", article_slug: "guia-de-ssds" });
    expect(parsed).not.toHaveProperty("visitor_id");
  });
  it("rejects an invalid article slug", () => { expect(outboundClickSchema.safeParse({ ...click, page_type: "blog", placement: "blog_card", article_slug: "slug com espaços" }).success).toBe(false); });
  it("does not propagate beacon or network errors into navigation", () => {
    vi.stubGlobal("window", { location: { href: "https://compareecompre.com/produto/awin:123", pathname: "/produto/awin:123", search: "" }, matchMedia: () => ({ matches: false }) });
    vi.stubGlobal("document", { referrer: "" }); vi.stubGlobal("navigator", { sendBeacon: () => { throw new Error("offline"); } });
    expect(() => recordOutboundClick({ id: "awin:123", source: "awin", store: "Kabum" }, "best_offer")).not.toThrow(); vi.unstubAllGlobals();
  });
});