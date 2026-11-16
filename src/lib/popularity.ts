import { normalizeGtin } from "./product-identifiers";
import { normalizePolicyText } from "./content-policy";
import { normalizeAwinMerchantName } from "./awin-allowlist";

// All ranking weights, thresholds and high-demand categories live here.
export const POPULARITY_CONFIG = {
  weights: { gtin: 15, stock: 20, image: 15, discount: 20, category: 30 },
  highDemandCategories: ["celular", "smartphone", "notebook", "tv", "televisor", "tênis", "placa de vídeo", "ssd", "monitor", "console"],
  fullDiscountPercent: 30,
  maxDiscountBonusPercent: 70,
  maxClickWeight: 0.6,
  clicksForHalfWeight: 100,
  productClicksForHalfScore: 10,
  windowDays: 30,
} as const;

export type PopularityRecord = {
  objectID: string; title?: string; store?: string; merchantId?: string; merchant_id?: string; organizationId?: string;
  source?: string; gtin?: string | null; imageUrl?: string | null;
  brand?: string | null; model?: string | null; comparison_variant?: Record<string, string>;
  status?: string; inStock?: boolean; price?: number; originalPrice?: number | null;
  category?: string | null; categoryName?: string | null;
  parent_product_id?: string | null; colour?: string | null; size?: string | null;
  attributes?: Array<{ name?: string; value?: string }>;
};

export function calculatePopularity(record: PopularityRecord, clicks = 0, totalClicks = 0): number {
  const c = POPULARITY_CONFIG;
  const words = ` ${normalizePolicyText([record.category, record.categoryName, record.title].filter(Boolean).join(" "))} `;
  const demand = c.highDemandCategories.some((term) => words.includes(` ${normalizePolicyText(term)} `));
  const discountPercent = record.price && record.originalPrice && record.originalPrice > record.price
    ? (record.originalPrice - record.price) / record.originalPrice * 100 : 0;
  const realDiscount = discountPercent > 0 && discountPercent <= c.maxDiscountBonusPercent
    ? Math.min(1, discountPercent / c.fullDiscountPercent) : 0;
  const base = (normalizeGtin(record.gtin) ? c.weights.gtin : 0)
    + (record.status === "active" && record.inStock !== false ? c.weights.stock : 0)
    + (/^https?:\/\//i.test(record.imageUrl ?? "") ? c.weights.image : 0)
    + realDiscount * c.weights.discount + (demand ? c.weights.category : 0);
  const total = Math.max(0, totalClicks);
  const weight = c.maxClickWeight * total / (total + c.clicksForHalfWeight);
  const count = Math.max(0, clicks);
  const behavioral = 100 * count / (count + c.productClicksForHalfScore);
  return Math.max(0, Math.min(100, Math.round(base * (1 - weight) + behavioral * weight)));
}

export function defaultVariantGrouping(store: string): boolean {
  return ["nike", "adidas"].includes(normalizeAwinMerchantName(store));
}

/** Enabled stores group sizes of the same product and colour, always scoped by source and store. */
export function productGroupId(record: PopularityRecord, enabled = record.source === "awin" && defaultVariantGrouping(record.store ?? "")): string {
  const store = normalizePolicyText(record.store ?? record.merchantId ?? record.objectID);
  if (!enabled || !record.source || !store) return `single:${record.objectID}`;
  const attributes = record.attributes ?? [];
  const attributeValue = (name: RegExp) => attributes.find((a) => name.test(a.name ?? ""))?.value;
  const colour = normalizePolicyText(record.colour ?? attributeValue(/^cor$/i) ?? "");
  if (!colour) return titleSizeGroupId(record, store);
  let title = normalizePolicyText(record.title ?? "");
  // Remove only explicit size values. Colour remains a separate key component and
  // arbitrary numbers (capacity, model etc.) are never stripped from the product name.
  const sizes = [record.size, ...attributes.filter((a) => /^tamanho$/i.test(a.name ?? "")).map((a) => a.value)];
  for (const value of sizes) {
    const term = normalizePolicyText(value ?? "");
    if (!term) continue;
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    title = title.replace(new RegExp(`(?:^| )${escaped}(?= |$)`, "g"), " ");
  }
  title = title.replace(/\b(?:tamanho|tam)\s+[a-z0-9]+\b/g, " ").replace(/\s+/g, " ").trim();
  const parent = normalizePolicyText(record.parent_product_id ?? "");
  const product = parent ? `parent:${parent}` : `title:${title}`;
  if (!parent && !title) return `single:${record.objectID}`;
  return `${record.source}|${store}|${product}|colour:${colour}`;
}

/** Shoe sizes accepted when a feed only carries the size inside the title. */
export const TITLE_SIZE_RANGE = { min: 30, max: 48 } as const;

function titleSize(value: string): boolean {
  if (!/^\d{2}$/.test(value)) return false;
  const size = Number(value);
  return size >= TITLE_SIZE_RANGE.min && size <= TITLE_SIZE_RANGE.max;
}

/**
 * Feeds without colour or parent code (e.g. Olympikus, Mizuno) repeat the same title
 * per size: "Tênis X 42 Preto". Remove only that standalone size number; the rest of
 * the title, including its colour words, must match exactly. Without a size number in
 * the title the colour is unknown, so the record stays on its own card.
 */
function titleSizeGroupId(record: PopularityRecord, store: string): string {
  const single = `single:${record.objectID}`;
  if (normalizePolicyText(record.parent_product_id ?? "")) return single;
  const words = normalizePolicyText(record.title ?? "").split(" ").filter(Boolean);
  const declared = normalizePolicyText(record.size ?? "");
  if (declared && !titleSize(declared)) return single;
  const positions = words.flatMap((word, index) => (declared ? word === declared : titleSize(word)) ? [index] : []);
  if (positions.length !== 1) return single;
  const title = words.filter((_, index) => index !== positions[0]).join(" ");
  if (!title) return single;
  return `${record.source}|${store}|title:${title}|colour:title`;
}

/** Sizes of the same grouped product, numerically when possible; sizes repeated across offers appear once. */
export function sortedVariantSizes<T extends { size: string }>(variants: T[]): T[] {
  const seen = new Set<string>();
  return variants.filter((variant) => {
    const key = normalizePolicyText(variant.size);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => {
    const left = Number(a.size.replace(",", ".")), right = Number(b.size.replace(",", "."));
    if (Number.isFinite(left) && Number.isFinite(right)) return left - right;
    return a.size.localeCompare(b.size, "pt-BR", { numeric: true });
  });
}

export const POPULARITY_INDEX_SETTINGS = {
  customRanking: ["desc(popularity_score)"],
  attributeForDistinct: "group_key",
  distinct: 1,
};