import { describe, expect, it } from "vitest";
import { guardedSetItem } from "./storage-quota-guard";

function fakeStorage(capacity: number) {
  const data = new Map<string, string>();
  const size = () => [...data.values()].reduce((n, v) => n + v.length, 0);
  return { data, length: 0, get lengthReal() { return data.size; },
    key: (i: number) => [...data.keys()][i] ?? null,
    removeItem: (k: string) => { data.delete(k); },
    set: (k: string, v: string) => { const prev = data.get(k)?.length ?? 0; if (size() - prev + v.length > capacity) throw Object.assign(new Error("full"), { name: "QuotaExceededError" }); data.set(k, v); } };
}
const wrap = (s: ReturnType<typeof fakeStorage>) => ({ get length() { return s.data.size; }, key: s.key, removeItem: s.removeItem });

describe("sessão com armazenamento cheio", () => {
  it("remove sessões antigas sb-* e salva a nova na segunda tentativa", () => {
    const s = fakeStorage(100); s.data.set("sb-old-auth-token", "x".repeat(90));
    const memory = new Map<string, string>();
    expect(guardedSetItem(wrap(s), s.set, memory, "sb-new-auth-token", "y".repeat(50))).toBe("retried");
    expect(s.data.has("sb-old-auth-token")).toBe(false);
    expect(s.data.get("sb-new-auth-token")).toHaveLength(50);
  });
  it("mantém a sessão em memória se nem assim couber, sem lançar erro", () => {
    const s = fakeStorage(10); s.data.set("outro", "z".repeat(10));
    const memory = new Map<string, string>();
    expect(guardedSetItem(wrap(s), s.set, memory, "sb-new-auth-token", "y".repeat(50))).toBe("memory");
    expect(memory.get("sb-new-auth-token")).toHaveLength(50);
    expect(s.data.has("outro")).toBe(true);
  });
  it("não mexe em chaves que não são de login", () => {
    const s = fakeStorage(5);
    expect(() => guardedSetItem(wrap(s), s.set, new Map(), "compare-tray", "y".repeat(50))).toThrow();
  });
});
