import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { AwinProduct } from "./awin-catalog";
import type { ProductDetail } from "./product-detail.functions";
import { isOfferExpired } from "./offer-freshness";
import { productIndexability } from "./product-indexability";
import type { PartnerQA } from "./partner-qa.server";
import { readRealPriceHistory } from './price-history.server';
import { partnerDescription, productSpecAttributes } from './product-content';
import { comparisonKey } from './product-comparison';
import { sortedVariantSizes } from './popularity';
import { productGalleryImages } from './product-gallery';
import { isMedicine, type MedicineInput } from './medicine-policy';
import { readProductIndexingPermission } from './product-indexing.server';

export async function getAwinProductDetail(id: string): Promise<ProductDetail | null> {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) return null;
  const db = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
  const { data, error } = await db.from("partner_catalog").select("record,last_synced_at").eq("object_id", id).eq("source", id.startsWith("lomadee-") ? "lomadee" : "awin").maybeSingle();
  // A failed read is an error, never "product not found": only a missing row answers 404.
  if (error) throw new Error("Não foi possível carregar o produto.");
  if (!data) return null;
  const p = data.record as unknown as AwinProduct & Record<string, unknown>;
  const history = await readRealPriceHistory(id);
  const feedImages = p.images?.length ? p.images : p.imageUrl ? [p.imageUrl] : [];
  // Extra photos read from the store's own product page, only for products whose feed brings a single photo.
  let pageImages: string[] = [];
  if (productGalleryImages(feedImages).length === 1) {
    const page = await db.from("product_page_images").select("images").eq("object_id", id).eq("status", "ok").maybeSingle();
    if (!page.error && Array.isArray(page.data?.images)) pageImages = page.data.images.filter((url): url is string => typeof url === "string" && url.startsWith("https://"));
  }
  const policy = productIndexability({ ...p, price_history: history.get(id) ?? [], last_synced_at: p.last_synced_at ?? data.last_synced_at }, Date.now(), await readProductIndexingPermission(id));
  if (p["price_review_status"] === "pending") return null;
  if (isMedicine(p as MedicineInput)) return null;
  const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN);
  const ratingValue = num(p["rating"] ?? p["average_rating"] ?? p["reviews_rating"]);
  const ratingCount = num(p["review_count"] ?? p["reviews"] ?? p["number_of_reviews"]);
  const source = id.startsWith("lomadee-") ? "lomadee" : "awin";
  const rating = ratingValue > 0 && ratingValue <= 5 && ratingCount > 0 ? { value: ratingValue, count: Math.round(ratingCount), source } : null;
  const groupKey = typeof p["group_key"] === "string" ? p["group_key"] : "";
  let variantSizes: NonNullable<ProductDetail["variantSizes"]> = [];
  if (groupKey && !groupKey.startsWith("single:")) {
    const siblings = await db.rpc("catalog_group_variants", { _source: source, _group_key: groupKey });
    if (!siblings.error) {
      variantSizes = sortedVariantSizes((siblings.data ?? []).flatMap((row) => {
        const size = typeof row.size === "string" ? row.size.trim() : "";
        const price = row.price === null ? null : Number(row.price);
        const visible = row.quality_status !== "rejected" && row.price_review_status !== "pending" && row.site_hidden !== "true"
          && !isOfferExpired({ last_synced_at: row.last_synced_at });
        return size && (visible || row.object_id === p.objectID) ? [{ id: row.object_id, size, price }] : [];
      }));
      if (variantSizes.length < 2) variantSizes = [];
    }
  }
  const eanRaw = p["ean"] ?? p["gtin"] ?? p["product_GTIN"];
  const ean = typeof eanRaw === "string" && /^\d{8,14}$/.test(eanRaw) ? eanRaw : null;
  return {
    comparisonKey: comparisonKey(p),
    variantSizes,
    shippingCost: typeof p['shippingCost'] === 'number' ? p['shippingCost'] : null,
    seoIndexable: policy.indexable, stale: policy.stale, priceHistory: policy.history,
    status: policy.unavailable ? "unavailable" : p.status,
    categoryName: p.categoryName,
    id: p.objectID, source: id.startsWith("lomadee-") ? "lomadee" : "awin", store: p.store, title: typeof p["grouped_title"] === "string" && p["grouped_title"] ? p["grouped_title"] : p.title,
    images: feedImages,
    pageImages,
    price: policy.unavailable || isOfferExpired(p) ? null : p.price,
    originalPrice: p.originalPrice, discountPercent: p.discountPercent,
    freeShipping: p.freeShipping, affiliateUrl: p.affiliateUrl,
    sellerCount: 1, category: p.category, description: partnerDescription(p.description),
    attributes: productSpecAttributes(p, source), pros: [], cons: [], qa: Array.isArray(p["qa"]) ? p["qa"] as PartnerQA[] : [], last_synced_at: p.last_synced_at ?? data.last_synced_at, rating, ean, storeLogoUrl: [p["storeLogoUrl"], p["merchant_logo"], p["store_logo"]].find((v): v is string => typeof v === "string" && v.startsWith("https://")) ?? null,
  };
}