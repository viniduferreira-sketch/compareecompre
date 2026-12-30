import { describe, expect, it } from "vitest";
import {
  isPromotableBlogPost,
  type BlogPromotionCandidate,
} from "./blog-promotions";

function post(id: string, slug = id, overrides: Partial<BlogPromotionCandidate> = {}): BlogPromotionCandidate {
  return {
    id,
    slug,
    categoria_id: null,
    status: "publicado",
    publicado_em: "2026-11-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("Blog promotions", () => {
  it("admits only published posts whose publication date has arrived", () => {
    const now = Date.parse("2026-11-11T00:00:00.000Z");
    expect(isPromotableBlogPost(post("published"), now)).toBe(true);
    expect(isPromotableBlogPost(post("draft", "draft", { status: "rascunho" }), now)).toBe(false);
    expect(isPromotableBlogPost(post("scheduled", "scheduled", { status: "agendado" }), now)).toBe(false);
    expect(isPromotableBlogPost(post("future", "future", { publicado_em: "2026-11-12T00:00:00.000Z" }), now)).toBe(false);
  });
});
