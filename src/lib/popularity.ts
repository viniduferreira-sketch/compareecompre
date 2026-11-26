import { normalizeGtin } from "./product-identifiers";
import { normalizePolicyText } from "./content-policy";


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

/** Every store groups same-store size/colour variants by default; admins can still switch a store off. */
export function defaultVariantGrouping(_store: string): boolean {
  return true;
}

/** Enabled stores group sizes of the same product and colour, always scoped by source and store. */
export function productGroupId(record: PopularityRecord, enabled = defaultVariantGrouping(record.store ?? "")): string {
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
  const position = titleSizePosition(words, declared);
  if (position < 0) return single;
  const title = words.filter((_, index) => index !== position).join(" ");
  if (!title) return single;
  return `${record.source}|${store}|title:${title}|colour:title`;
}

/**
 * Index of the one size number in the title. The declared size wins; when the feed's
 * size field disagrees with the title (e.g. title "35", size "36"), the single in-range
 * number of the title is used instead. Ambiguous titles return -1.
 */
function titleSizePosition(words: string[], declared: string): number {
  const matching = declared ? words.flatMap((word, index) => word === declared ? [index] : []) : [];
  const positions = matching.length ? matching : words.flatMap((word, index) => titleSize(word) ? [index] : []);
  return positions.length === 1 ? positions[0]! : -1;
}

/** Any shared size/colour group (title-size, colour or parent keyed); singletons excluded. */
export function isSharedVariantGroup(groupKey: string | null | undefined): boolean {
  return typeof groupKey === "string" && groupKey !== "" && !groupKey.startsWith("single:");
}

export function isTitleSizeGroup(groupKey: string | null | undefined): boolean {
  return typeof groupKey === "string" && !groupKey.startsWith("single:") && groupKey.endsWith("|colour:title");
}

/** Original title (case and accents kept) without the size number used for grouping. */
export function titleWithoutSize(title: string, size?: string | null): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const declared = normalizePolicyText(size ?? "");
  const position = titleSizePosition(words.map((word) => normalizePolicyText(word)), declared && titleSize(declared) ? declared : "");
  return position < 0 ? title : words.filter((_, index) => index !== position).join(" ");
}

/** Shared card/page name only for title-size groups with at least two active offers. */
export function sizeGroupTitles(members: Array<{ objectID: string; title?: string | null; size?: string | null; group_key?: string | null; status?: string | null }>) {
  const counts = new Map<string, number>();
  for (const member of members) if (isSharedVariantGroup(member.group_key) && member.status === "active") counts.set(member.group_key!, (counts.get(member.group_key!) ?? 0) + 1);
  return new Map(members.map((member) => {
    if (member.status !== "active" || (counts.get(member.group_key ?? "") ?? 0) < 2 || !member.title) return [member.objectID, null] as const;
    const named = titleWithoutSize(member.title, member.size);
    return [member.objectID, named !== member.title ? named : null] as const;
  }));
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