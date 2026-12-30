export function activeCouponDates(startsAt: string | null, expiresAt: string | null, now = Date.now()) {
  return (!startsAt || (Number.isFinite(Date.parse(startsAt)) && Date.parse(startsAt) <= now)) &&
    (!expiresAt || (Number.isFinite(Date.parse(expiresAt)) && Date.parse(expiresAt) > now));
}

export type Coupon = {
  id: string; source: string; merchant_id: string; store: string; logo_url: string | null;
  title: string; description: string | null; code: string; affiliate_url: string;
  starts_at: string | null; expires_at: string | null; status: string; last_synced_at: string;
};