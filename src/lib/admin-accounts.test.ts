import { describe, expect, it } from "vitest";
import { isValidAdminEmail, normalizeAdminEmail, safeOrigin } from "./admin-accounts";
describe("admin accounts", () => {
  it("normaliza e-mail para comparar com a lista", () => expect(normalizeAdminEmail(" ViniDuFerreira@Gmail.com ")).toBe("viniduferreira@gmail.com"));
  it("recusa e-mail inválido", () => expect(isValidAdminEmail("sem-arroba")).toBe(false));
  it("aceita só origem https sem caminho", () => { expect(safeOrigin("https://compareecompre.com")).toBe("https://compareecompre.com"); expect(safeOrigin("https://x.com/a")).toBeNull(); expect(safeOrigin("http://evil.com")).toBeNull(); });
});
