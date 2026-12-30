import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { getMeliToken, withAffiliate } from "@/lib/search-offers.functions";
import type { PartnerQA } from "@/lib/partner-qa.server";
import { productIndexability } from "./product-indexability";
import { partnerDescription, productSpecAttributes } from './product-content';
import { comparisonKey } from './product-comparison';
import { isMedicine, type MedicineInput } from './medicine-policy';
import { outboundPath, publicProductId, resolveProductId } from './product-code';

export type ProductAttribute = { name: string; value: string };

export type ProductDetail = {
  seoIndexable: boolean;
  /** Canonical product id: the main variant of a shared size/colour group, otherwise the product itself. */
  canonicalId?: string;
  stale: boolean;
  priceHistory: Array<{ date: string; price: number }>;
  source: string;
  store: string;
  storeLogoUrl?: string | null;
  last_synced_at?: string;
  status?: string | undefined;
  categoryName?: string | null;
  officialStore?: boolean;
  sellerName?: string | null;
  sellerLevel?: string | null;
  id: string;
  title: string;
  images: string[];
  /** Extra photos from the store's product page (gallery only). */
  pageImages?: string[];
  price: number | null;
  originalPrice: number | null;
  discountPercent: number | null;
  freeShipping: boolean;
  affiliateUrl: string;
  sellerCount: number;
  category: string | null;
  description: string;
  attributes: Array<ProductAttribute & { source?: string }>;
  pros: string[];
  cons: string[];
  qa: PartnerQA[];
  /** Real partner rating only; null hides the stars (never mocked). */
  rating?: { value: number; count: number; source: string } | null;
  ean?: string | null;
  comparisonKey?: string | null;
  shippingCost?: number | null;
  /** Sizes of the same store product and colour when variants are grouped; empty hides the list. */
  variantSizes?: Array<{ id: string; size: string; price: number | null }>;
};

function isPartnerQA(value: unknown): value is PartnerQA {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item["pergunta"] === "string"
    && typeof item["data"] === "string"
    && typeof item["source"] === "string"
    && (item["resposta"] === undefined || typeof item["resposta"] === "string");
}

type IndexedRecord = {
  record?: Record<string, unknown>;
  qa: PartnerQA[];
  status?: string | undefined;
  categoryName?: string | null;
  officialStore?: boolean;
  sellerName?: string | null;
  sellerLevel?: string | null;
  priceReviewStatus?: string | undefined;
  failed?: true;
};

async function getIndexedRecord(productId: string): Promise<IndexedRecord> {
  try {
    const { getAlgoliaIndexingConfig } = await import("@/lib/algolia-indexing.server");
    const { client, indexName } = getAlgoliaIndexingConfig();
    const record = await client.getObject<Record<string, unknown> & {
      qa?: unknown;
      status?: string;
      categoryName?: string | null;
      official_store_id?: number | null;
      seller_nickname?: string | null;
      seller_level?: string | null;
      price_review_status?: string;
    }>({
      indexName,
      objectID: productId,
    });
    return {
      record,
      qa: Array.isArray(record.qa)
        ? record.qa.filter(isPartnerQA).sort((left, right) => Date.parse(right.data) - Date.parse(left.data))
        : [],
      status: record.status,
      categoryName: record.categoryName ?? null,
      officialStore: !!record.official_store_id,
      sellerName: record.seller_nickname ?? null,
      sellerLevel: record.seller_level ?? null,
      priceReviewStatus: record.price_review_status,
    };
  } catch (error) {
    console.warn("Indexed product record unavailable", productId, error);
    // Only an explicit "does not exist" answer means the product is missing; any other failure is a lookup error.
    const missing = (error as { status?: unknown } | null)?.status === 404;
    return missing ? { qa: [] } : { qa: [], failed: true };
  }
}

type MeliProduct = {
  id: string;
  name: string;
  domain_id?: string;
  pictures?: { url?: string; secure_url?: string }[];
  short_description?: { content?: string };
  attributes?: { name?: string; value_name?: string | null }[];
};

type MeliItem = {
  price: number;
  original_price: number | null;
  shipping?: { free_shipping?: boolean };
};

/** Product page data as the browser receives it: own codes and /ir/ links only, with the spec sheet already built. */
export type PublicProductDetail = Omit<ProductDetail, 'source' | 'attributes' | 'description'> & {
  description: '';
  attributes: ProductAttribute[];
  specs: Array<{ name: string; value: string; derived?: boolean }>;
};

const SOURCE_LABEL: Record<string, string> = { mercadolivre: "Mercado Livre" };

/** Strips the partner network from a product detail: IDs become /produto/<name>-<code>, links become /ir/<code>. */
export async function publicProductDetail(objectID: string, detail: ProductDetail, canonicalId: string): Promise<PublicProductDetail> {
  const { partnerAttributes } = await import('./product-content');
  const { presentationSpecs } = await import('./product-presentation-specs');
  const { publicLogoUrl } = await import('./public-catalog');
  // The store's own description is read here only to complete the spec sheet; its text never reaches the page.
  const specs = presentationSpecs(partnerAttributes({ attributes: detail.attributes, ean: detail.ean }, detail.source), detail.description, detail.source)
    .map(({ source: _source, ...spec }) => spec);
  const { source, attributes, description: _description, ...rest } = detail;
  const via = SOURCE_LABEL[source] ?? detail.store;
  return {
    ...rest,
    id: publicProductId(objectID, detail.title),
    canonicalId: publicProductId(canonicalId, detail.title),
    affiliateUrl: detail.affiliateUrl ? outboundPath(objectID) : '',
    storeLogoUrl: publicLogoUrl(detail.storeLogoUrl ?? null),
    description: '',
    specs,
    attributes: attributes.map(({ source: _attributeSource, ...attribute }) => attribute),
    qa: detail.qa.map(item => ({ ...item, source: via })),
    rating: detail.rating ? { ...detail.rating, source: via } : detail.rating ?? null,
    ...(detail.variantSizes ? { variantSizes: detail.variantSizes.map(size => ({ ...size, id: publicProductId(size.id, detail.title) })) } : {}),
  };
}

export const getProductDetail = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ id: z.string().min(3).max(260).regex(/^[\w.-]+$/) }).parse(data))
  .handler(async ({ data }): Promise<PublicProductDetail | null> => {
    // Accepts the public address part (name-code), a bare code or an old internal ID.
    const resolved = resolveProductId(data.id);
    if (!resolved) return null;
    const { readCanonicalProductId } = await import("./product-canonical.server");
    const [detail, canonicalId] = await Promise.all([readProductDetail(resolved.objectID), readCanonicalProductId(resolved.objectID)]);
    return detail ? publicProductDetail(resolved.objectID, detail, canonicalId) : null;
  });

/** Server-only: true when the ID is a product this site already lists (never reaches partner APIs). */
export async function productInCatalog(id: string): Promise<boolean> {
  if (!/^[\w.-]{3,130}$/.test(id)) return false;
  if (id.startsWith("awin-") || id.startsWith("lomadee-")) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("partner_catalog").select("object_id").eq("object_id", id).maybeSingle();
    return Boolean(data);
  }
  const indexed = await getIndexedRecord(id);
  return typeof indexed.record?.["title"] === "string";
}

async function readProductDetail(id: string): Promise<ProductDetail | null> {
    const data = { id };
    {
    if (data.id.startsWith("awin-") || data.id.startsWith("lomadee-")) {
      const { getAwinProductDetail } = await import("@/lib/awin-product.server");
      return getAwinProductDetail(data.id);
    }
    const indexed = await getIndexedRecord(data.id);
    // A failed lookup is an error (retried, then the error page), never "product not found": a real product must not answer 404.
    if (indexed.failed) throw new Error("Não foi possível carregar o produto.");
    if (indexed.priceReviewStatus === "pending") return null;
    // Medicines are never shown, whatever flags the stored record carries.
    if (indexed.record && isMedicine(indexed.record as MedicineInput)) return null;
    const { readRealPriceHistory } = await import('./price-history.server');
    const history = await readRealPriceHistory(data.id);
    const record: Record<string, unknown> = { ...indexed.record, price_history: history.get(data.id) ?? [] };
    const { readProductIndexingPermission } = await import('./product-indexing.server');
    const policy = productIndexability(record, Date.now(), await readProductIndexingPermission(data.id));
    const fallback: ProductDetail | null = typeof record["title"] === "string" ? {
      id: data.id, title: record["title"], source: "mercadolivre", store: "Mercado Livre",
      seoIndexable: policy.indexable, stale: policy.stale, priceHistory: policy.history,
      status: policy.unavailable ? "unavailable" : indexed.status,
      ...(typeof record["last_synced_at"] === "string" ? { last_synced_at: record["last_synced_at"] } : {}),
      categoryName: indexed.categoryName ?? null, category: typeof record["category"] === "string" ? record["category"] : null,
      images: Array.isArray(record["images"]) ? record["images"].filter((v): v is string => typeof v === "string") : typeof record["imageUrl"] === "string" ? [record["imageUrl"]] : [],
      price: policy.unavailable ? null : typeof record["price"] === "number" ? record["price"] : null,
      originalPrice: null, discountPercent: null, freeShipping: false,
      affiliateUrl: typeof record["affiliateUrl"] === "string" ? record["affiliateUrl"] : "",
      sellerCount: 0, description: partnerDescription(record['description']),
      comparisonKey: comparisonKey(record),
      ean: typeof record['gtin'] === 'string' ? record['gtin'] : null,
      attributes: productSpecAttributes({ ...record, attributes: Array.isArray(record['spec_attributes']) && record['spec_attributes'].length ? record['spec_attributes'] : record['attributes'] }, 'mercadolivre'), pros: [], cons: [], qa: indexed.qa,
    } : null;
    if (policy.unavailable) return fallback;
    const token = await getMeliToken();
    if (!token) return fallback;

    const headers = { Authorization: `Bearer ${token}`, Accept: "application/json" };

    const productRes = await fetch(`https://api.mercadolibre.com/products/${data.id}`, { headers });
    if (!productRes.ok) {
      console.error("Mercado Livre product detail failed", productRes.status);
      return fallback;
    }
    const product = (await productRes.json()) as MeliProduct;

    let price: number | null = null;
    let originalPrice: number | null = null;
    let freeShipping = false;
    let sellerCount = 0;

    try {
      const itemsRes = await fetch(
        `https://api.mercadolibre.com/products/${data.id}/items?limit=20`,
        { headers },
      );
      if (itemsRes.ok) {
        const json = (await itemsRes.json()) as { results?: MeliItem[] };
        const items = (json.results ?? []).filter((item) => typeof item.price === "number");
        sellerCount = items.length;
        if (items.length > 0) {
          const cheapest = items.reduce((best, item) => (item.price < best.price ? item : best));
          price = cheapest.price;
          originalPrice =
            cheapest.original_price && cheapest.original_price > cheapest.price
              ? cheapest.original_price
              : null;
          freeShipping = Boolean(cheapest.shipping?.free_shipping);
        }
      }
    } catch (error) {
      console.error("Mercado Livre items error", error);
    }

    const attributes: ProductAttribute[] = (product.attributes ?? [])
      .filter((attribute) => attribute.name && attribute.value_name)
      .map((attribute) => ({ name: attribute.name as string, value: attribute.value_name as string }));

    const images = (product.pictures ?? [])
      .map((picture) => picture.secure_url ?? picture.url)
      .filter((url): url is string => Boolean(url))
      .slice(0, 8);
    const qa = indexed.qa;

    return {
      seoIndexable: policy.indexable,
      stale: policy.stale,
      priceHistory: policy.history,
      ...(fallback?.last_synced_at ? { last_synced_at: fallback.last_synced_at } : {}),
      source: "mercadolivre",
      comparisonKey: fallback?.comparisonKey ?? null,
      ean: fallback?.ean ?? null,
      store: "Mercado Livre",
      status: indexed.status,
      categoryName: indexed.categoryName ?? null,
      officialStore: indexed.officialStore ?? false,
      sellerName: indexed.sellerName ?? null,
      sellerLevel: indexed.sellerLevel ?? null,
      id: product.id,
      title: product.name,
      images,
      price,
      originalPrice,
      discountPercent:
        originalPrice && price ? Math.round(((originalPrice - price) / originalPrice) * 100) : null,
      freeShipping,
      affiliateUrl: withAffiliate(`https://www.mercadolivre.com.br/p/${product.id}`),
      sellerCount,
      category: product.domain_id ?? null,
      description: partnerDescription(product.short_description?.content) || fallback?.description || '',
      attributes: attributes.length ? attributes : fallback?.attributes ?? [],
      pros: [],
      cons: [],
       qa,
    };
  }
}
