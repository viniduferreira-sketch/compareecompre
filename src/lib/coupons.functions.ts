import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

export const getActiveCoupons = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const [{ readVisibleCoupons }, { couponCode }, { publicLogoUrl }] = await Promise.all([import("./coupons.server"), import("./product-code"), import("./public-catalog")]);
  // Public shape: the site's own /ir/cupom/ link; provider, merchant ID and tracked link stay on the server.
  return (await readVisibleCoupons()).map(({ id, store, logo_url, title, description, code, starts_at, expires_at, last_synced_at, store_slug }) => ({
    id: couponCode(id), store, logo_url: publicLogoUrl(logo_url), title, description, code, affiliate_url: `/ir/cupom/${couponCode(id)}`, starts_at, expires_at, last_synced_at, store_slug,
  }));
});

export const getCouponsAvailable = createServerFn({ method: "GET" }).handler(async () => {
  const { hasVisibleCoupons } = await import("./coupons.server");
  return hasVisibleCoupons();
});
