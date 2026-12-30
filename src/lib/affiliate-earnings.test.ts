import { describe, expect, it } from "vitest";
import { DEFAULT_MONTHLY_GOAL, normalizeStatus, parseEarningsCsv, storeLines, totals, type StatRow, type TxRow } from "./affiliate-earnings";

const f = { network: "all", account: "all" } as const;
describe("faturamento", () => {
  it("default goal is R$ 1.621", () => expect(DEFAULT_MONTHLY_GOAL).toBe(1621));
  it("maps statuses", () => {
    expect(normalizeStatus("Aprovado")).toBe("approved");
    expect(normalizeStatus("declined")).toBe("declined");
    expect(normalizeStatus("Em análise")).toBe("pending");
  });
  it("conversion ignores networks without clicks", () => {
    const stats: StatRow[] = [{ network: "awin", account: "3171077", store: "Nike", period_month: "2026-12-01", clicks: 100, sales: 2, pending_commission: 10, approved_commission: 0, declined_commission: 0, origin: "api" }];
    const txs: TxRow[] = [{ network: "mercadolivre", account: "", external_id: "1", store: "Loja", transaction_date: "2026-12-03T12:00:00Z", sale_amount: 50, commission: 5, status: "approved", origin: "api" }];
    const lines = storeLines(stats, txs, "2026-12-01", f);
    expect(lines.find((l) => l.network === "mercadolivre")?.clicks).toBeNull();
    const t = totals(lines);
    expect(t.sales).toBe(3);
    expect(t.conversion).toBe(0.02);
  });
  it("manual Mercado Livre month replaces its CSV rows", () => {
    const stats: StatRow[] = [{ network: "mercadolivre", account: "", store: "Mercado Livre", period_month: "2026-12-01", clicks: 40, sales: 1, pending_commission: 0, approved_commission: 7, declined_commission: 0, origin: "manual" }];
    const txs: TxRow[] = [{ network: "mercadolivre", account: "", external_id: "x", store: "Mercado Livre", transaction_date: "2026-12-03T12:00:00Z", sale_amount: 0, commission: 99, status: "approved", origin: "csv" }];
    expect(totals(storeLines(stats, txs, "2026-12-01", f)).approved).toBe(7);
  });
  it("parses semicolon CSV with BR money", () => {
    const r = parseEarningsCsv("Data;Pedido;Comissão;Status\n03/12/2026;A1;1.234,50;Aprovado");
    expect(r.rows[0]?.commission).toBe(1234.5);
    expect(r.rows[0]?.status).toBe("approved");
  });
});
