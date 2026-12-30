/** Public feed aliases are normalized at the storefront boundary, not per component. */
export type StorefrontRecord = {
  store?: string;
  merchant_name?: string;
  loja?: string;
  storeLogoUrl?: string | null;
  merchant_logo?: string | null;
  store_logo?: string | null;
  affiliateUrl?: string;
  source?: string;
};

export function storefrontIdentity(record: StorefrontRecord) {
  const store = [record.store, record.merchant_name, record.loja].find((value) => value?.trim())?.trim() ?? "Loja parceira";
  const storeLogoUrl = [record.storeLogoUrl, record.merchant_logo, record.store_logo].find((value) => value?.startsWith("https://")) ?? null;
  // Every importer stores the partner link as affiliateUrl; on public pages it is already the site's /ir/ route.
  const affiliateUrl = record.affiliateUrl || "";
  return { store, storeLogoUrl, affiliateUrl };
}