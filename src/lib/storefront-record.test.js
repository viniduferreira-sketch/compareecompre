import { test } from "node:test";
import assert from "node:assert/strict";
import { storefrontIdentity } from "./storefront-record.ts";

test("merchant_name identifies Promo Farma without a fixed Mercado Livre label", () => {
  assert.equal(storefrontIdentity({ merchant_name: "Promo Farma" }).store, "Promo Farma");
});
test("loja identifies Reserva when the normalized store field is absent", () => {
  assert.equal(storefrontIdentity({ loja: "Reserva" }).store, "Reserva");
});
test("Awin uses its own tracked deep link", () => {
  // The partner's deep link is resolved only by the /ir/ route on the server; the storefront uses affiliateUrl.
  assert.equal(storefrontIdentity({ source: "awin", affiliateUrl: "/ir/fm7rhidcoy9l" }).affiliateUrl, "/ir/fm7rhidcoy9l");
});
test("Lomadee preserves its tracked affiliate link", () => {
  assert.equal(storefrontIdentity({ source: "lomadee", affiliateUrl: "https://lmd.to/promofarma" }).affiliateUrl, "https://lmd.to/promofarma");
});
test("official feed logo is preserved", () => {
  assert.equal(storefrontIdentity({ merchant_logo: "https://example.com/logo.png" }).storeLogoUrl, "https://example.com/logo.png");
});