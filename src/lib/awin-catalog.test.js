import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeAwinProduct, authorizedAwinWorkflow, awinExpiryTimestamp } from "./awin-catalog.ts";
const row = { aw_product_id: "123", merchant_id: "456", product_name: "Tênis branco", search_price: "199,90", merchant_name: "Reserva", aw_deep_link: "https://www.awin1.com/cread.php?awinmid=456", merchant_image_url: "https://example.com/tenis.jpg", in_stock: "1", currency: "BRL" };
const date = "2026-11-05T19:00:00.000Z";
test("Centauro counters 1 through 10 are not expiry dates", () => {
  for (const valid_to of Array.from({ length: 10 }, (_, i) => String(i + 1))) {
    assert.equal(awinExpiryTimestamp(valid_to), null);
    const product = normalizeAwinProduct({ ...row, merchant_name: 'Centauro BR', is_for_sale: '1', valid_to }, date);
    assert.equal(product?.status, 'active');
    assert.equal(product?.inStock, true);
  }
});
test("real expired dates still mark offers unavailable", () => {
  for (const valid_to of ['2026-11-04', '2026-11-05T18:00:00Z', '2026-11-05T15:00:00-03:00'])
    assert.equal(normalizeAwinProduct({ ...row, valid_to }, date)?.status, 'unavailable');
});
test("future dates do not expire offers", () => {
  assert.equal(normalizeAwinProduct({ ...row, valid_to: '2026-12-31' }, date)?.status, 'active');
});
test("invalid dates and missing values cannot expire offers", () => {
  for (const valid_to of ['', 'invalid', '2026-02-30', '2026-13-01', '2026', '11/05'])
    assert.equal(awinExpiryTimestamp(valid_to), null);
});
test("ignoring counters never overrides explicit unavailability", () => {
  for (const evidence of [{ in_stock: '0' }, { is_for_sale: '0' }, { stock_status: 'unavailable' }, { page_unavailable: '1' }])
    assert.equal(normalizeAwinProduct({ ...row, valid_to: '1', ...evidence }, date)?.status, 'unavailable');
});
test("Awin preserves merchant, tracked link, decimal price and source", () => {
  const p = normalizeAwinProduct(row, date);
  assert.equal(p?.price, 199.9); assert.equal(p?.store, "Reserva");
  assert.equal(p?.affiliateUrl, row.aw_deep_link); assert.equal(p?.source, "awin"); assert.equal(p?.last_synced_at, date);
});
test("source-qualified IDs prevent merchant and partner collisions", () => {
  assert.equal(normalizeAwinProduct(row, date)?.objectID, "awin-456-123");
  assert.equal(normalizeAwinProduct({ ...row, merchant_id: "789" }, date)?.objectID, "awin-789-123");
});
test("out of stock is marked unavailable without deletion", () => {
  assert.equal(normalizeAwinProduct({ ...row, in_stock: "0" }, date)?.status, "unavailable");
});
test("invalid prices and untracked unsafe URLs are rejected", () => {
  assert.equal(normalizeAwinProduct({ ...row, search_price: "0" }, date), null);
  assert.equal(normalizeAwinProduct({ ...row, aw_deep_link: "javascript:alert(1)" }, date), null);
});
test("absent partner data is never invented", () => {
  const p = normalizeAwinProduct(row, date);
  assert.equal(p?.description, ""); assert.deepEqual(p?.qa, []); assert.deepEqual(p?.attributes, []);
});
test("only the configured main workflow may ingest", () => {
  const repo = "viniduferreira-sketch/compareecompre";
  const c = { repository: repo, ref: "refs/heads/main", workflow_ref: `${repo}/.github/workflows/awin-import.yml@refs/heads/main`, event_name: "schedule" };
  assert.equal(authorizedAwinWorkflow(c, repo), true);
  assert.equal(authorizedAwinWorkflow({ ...c, ref: "refs/heads/other" }, repo), false);
  assert.equal(authorizedAwinWorkflow({ ...c, repository: "other/repo" }, repo), false);
  assert.equal(authorizedAwinWorkflow({ ...c, event_name: "pull_request" }, repo), false);
});