import { describe, expect, it } from "vitest";
import { isSharedGroup, pickCanonicalId } from "./product-canonical";

describe("variant canonical", () => {
  it("points every member to the cheapest visible variant", () => {
    const members = [{ objectID: "awin-3", price: 300 }, { objectID: "awin-1", price: 199.9 }, { objectID: "awin-2", price: 120, site_hidden: true }];
    expect(pickCanonicalId(members, "awin-3")).toBe("awin-1");
  });
  it("breaks price ties by the smallest id", () => {
    expect(pickCanonicalId([{ objectID: "b", price: 10 }, { objectID: "a", price: 10 }], "b")).toBe("a");
  });
  it("keeps the page itself when nothing is found", () => {
    expect(pickCanonicalId([], "MLB1")).toBe("MLB1");
  });
  it("treats single keys as not grouped", () => {
    expect(isSharedGroup("single:MLB1")).toBe(false);
    expect(isSharedGroup("awin|nike|title:x|colour:preto")).toBe(true);
  });
});
