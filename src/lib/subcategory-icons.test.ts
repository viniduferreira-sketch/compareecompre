import { describe, expect, it } from "vitest";
import { CATEGORY_MENU } from "./category-menu";
import { SUBCATEGORY_EMOJI } from "./subcategory-icons";

describe("subcategory emoji", () => {
  const names = new Set(CATEGORY_MENU.flatMap(d => d.types.map(t => t.name)));
  it("only maps real taxonomy names", () => {
    for (const name of Object.keys(SUBCATEGORY_EMOJI)) expect(names.has(name), name).toBe(true);
  });
  it("gives Pelúcias the teddy bear and Tênis the running shoe", () => {
    expect(SUBCATEGORY_EMOJI["Pelúcias"]).toBe("teddy_bear");
    expect(SUBCATEGORY_EMOJI["Tênis"]).toBe("running_shoe");
  });
});
