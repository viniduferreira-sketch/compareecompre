import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

export const getActiveCoupons = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const { readVisibleCoupons } = await import("./coupons.server");
  return readVisibleCoupons();
});
