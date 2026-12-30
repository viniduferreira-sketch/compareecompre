import { describe, expect, it } from "vitest";
import { planAbsentUnavailable } from "./ml-absence";

const rec = (id: string, source = "mercadolivre", status = "active") => ({ objectID: id, source, status });

describe("planAbsentUnavailable", () => {
  it("marks ML products missing from the round", () => {
    const all = [rec("a"), rec("b"), rec("c"), rec("d"), rec("e")];
    expect(planAbsentUnavailable(all, new Set(["a", "b", "c", "d"])).ids).toEqual(["e"]);
  });
  it("never touches other partners", () => {
    expect(planAbsentUnavailable([rec("a"), rec("x", "awin")], new Set(["a"])).ids).toEqual([]);
  });
  it("writes nothing when more than 30% would go unavailable", () => {
    const r = planAbsentUnavailable([rec("a"), rec("b"), rec("c")], new Set(["a"]));
    expect(r.blocked).toBe(true);
    expect(r.ids).toEqual([]);
  });
  it("allows exactly 30%", () => {
    const all = Array.from({ length: 10 }, (_, i) => rec(String(i)));
    expect(planAbsentUnavailable(all, new Set(["0","1","2","3","4","5","6"])).ids).toHaveLength(3);
  });
});
