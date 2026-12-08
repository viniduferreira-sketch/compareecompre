import { validProductImage } from './rail-products';
import { OFFER_FRESHNESS_HOURS } from './offer-freshness';
import { taxonomyFields, type ProductTaxonomyInput } from './product-taxonomy';
import { attributeFields, type AttributeInput } from './product-attributes';

/** Records without last_synced_at are legacy and stay fresh (isOfferExpired returns false), so they get a far-future stamp. */
export const LEGACY_SYNC_TS = 9_999_999_999;

/**
 * Index-only copies of the listing rules, so Algolia can count exactly what listings show:
 * image_missing mirrors validProductImage and last_synced_ts (Unix seconds) mirrors the 48-hour freshness rule.
 */
export function listingFields(record: { imageUrl?: string | null | undefined; last_synced_at?: string | null | undefined }) {
  const synced = record.last_synced_at ? Date.parse(record.last_synced_at) : NaN;
  return {
    image_missing: !validProductImage(record.imageUrl),
    last_synced_ts: record.last_synced_at ? (Number.isFinite(synced) ? Math.floor(synced / 1000) : 0) : LEGACY_SYNC_TS,
  };
}

/** Full-record writers also stamp the site department, product type and the type's attribute filters (attr_*). */
export function withListingFields<T extends { imageUrl?: string | null | undefined; last_synced_at?: string | null | undefined } & { [K in keyof ProductTaxonomyInput]?: ProductTaxonomyInput[K] | undefined }>(records: T[]) {
  return records.map(record => {
    const taxonomy = taxonomyFields(record);
    // Medicines are hidden everywhere the site already hides products (listings, search, sitemap, filters).
    return { ...record, ...listingFields(record), ...taxonomy, ...attributeFields(record as AttributeInput, taxonomy.department, taxonomy.site_type), ...(taxonomy.medicine ? { site_hidden: true } : {}) };
  });
}

/** Filter for listings whose counts must match what is shown; `freshOnly` applies the 48-hour rule. */
export function listedFilter(freshOnly: boolean, now = Date.now(), imageBlockedStores: readonly string[] = []) {
  // Rounded to ten minutes so repeated listings share one cutoff (and one cached database answer).
  const cutoff = Math.floor((now - OFFER_FRESHNESS_HOURS * 3600_000) / 600_000) * 600;
  return [photoFilter(imageBlockedStores), freshOnly ? `last_synced_ts >= ${cutoff}` : ''].filter(Boolean).join(' AND ');
}

/** Valid photo, or a store whose images are not authorized (listed with a neutral placeholder). */
export function photoFilter(imageBlockedStores: readonly string[] = []) {
  if (!imageBlockedStores.length) return 'NOT image_missing:true';
  return `(NOT image_missing:true OR ${imageBlockedStores.map(store => `store:"${store.replace(/"/g, '\\"')}"`).join(' OR ')})`;
}

/** Default ordering: products with a photo always come before image-blocked stores' placeholders. */
export const PHOTO_FIRST = ['image_missing:false'];

/** Records that have neither image_missing value lack the listing fields (written by an older writer). */
export const MISSING_LISTING_FIELDS = 'NOT image_missing:true AND NOT image_missing:false';
