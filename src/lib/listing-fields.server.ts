import { getAlgoliaIndexingConfig } from './algolia-indexing.server';
import { listingFields, MISSING_LISTING_FIELDS } from './listing-fields';
import { OUTDATED_TAXONOMY, TAXONOMY_INPUT_ATTRIBUTES, taxonomyFields, type ProductTaxonomyInput } from './product-taxonomy';
import { storeMatches, type StoreControl } from './partner-stores';

type TaxonomyHit = ProductTaxonomyInput & { objectID: string; medicine?: boolean; source?: string; merchant_id?: string; organizationId?: string };
/** Partial update for one record: new taxonomy plus the site_hidden change a medicine flag implies. */
export function taxonomyUpdate(hit: TaxonomyHit, stores?: StoreControl[]): Record<string, unknown> {
  const fields = taxonomyFields(hit);
  if (fields.medicine) return { objectID: hit.objectID, ...fields, site_hidden: true };
  if (hit.medicine === true && stores) {
    const record = { ...(hit.source ? { source: hit.source } : {}), ...(hit.store ? { store: hit.store } : {}), ...(hit.merchant_id ? { merchant_id: hit.merchant_id } : {}), ...(hit.organizationId ? { organizationId: hit.organizationId } : {}) };
    return { objectID: hit.objectID, ...fields, site_hidden: stores.some(store => storeMatches(store, record) && !store.display_enabled) };
  }
  return { objectID: hit.objectID, ...fields };
}

/**
 * Adds listing fields to records saved without them (they would fail the freshness filter and vanish from
 * store pages). Bounded per run; called after the scheduled sync so gaps heal within one cycle.
 */
export async function healListingFields(limit = 5000) {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const updates: Record<string, unknown>[] = [];
  await client.browseObjects<{ imageUrl?: string | null; last_synced_at?: string | null }>({
    indexName,
    browseParams: { query: '', hitsPerPage: 1000, filters: MISSING_LISTING_FIELDS, attributesToRetrieve: ['imageUrl', 'last_synced_at'] },
    aggregator: (response) => {
      for (const hit of response.hits) if (updates.length < limit) updates.push({ objectID: hit.objectID, ...listingFields(hit) });
    },
  });
  for (let i = 0; i < updates.length; i += 1000) {
    await client.partialUpdateObjects({ indexName, objects: updates.slice(i, i + 1000), createIfNotExists: false, waitForTasks: false });
  }
  return updates.length;
}


/**
 * Same bounded healing for the department/type fields (older writers or older rules). Medicines get
 * site_hidden; a record that stops being a medicine is shown again only when its store is displayed.
 */
export async function healTaxonomyFields(limit = 5000, stores?: StoreControl[]) {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const updates: Record<string, unknown>[] = [];
  await client.browseObjects<ProductTaxonomyInput & { medicine?: boolean; source?: string; merchant_id?: string; organizationId?: string }>({
    indexName,
    browseParams: { query: '', hitsPerPage: 1000, filters: OUTDATED_TAXONOMY, attributesToRetrieve: [...TAXONOMY_INPUT_ATTRIBUTES, 'medicine', 'source', 'merchant_id', 'organizationId'] },
    aggregator: (response) => {
      for (const hit of response.hits) if (updates.length < limit) updates.push(taxonomyUpdate(hit, stores));
    },
  });
  for (let i = 0; i < updates.length; i += 1000) {
    await client.partialUpdateObjects({ indexName, objects: updates.slice(i, i + 1000), createIfNotExists: false, waitForTasks: false });
  }
  return updates.length;
}
