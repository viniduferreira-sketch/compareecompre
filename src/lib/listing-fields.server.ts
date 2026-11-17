import { getAlgoliaIndexingConfig } from './algolia-indexing.server';
import { listingFields, MISSING_LISTING_FIELDS } from './listing-fields';
import { OUTDATED_TAXONOMY, TAXONOMY_INPUT_ATTRIBUTES, taxonomyFields, type ProductTaxonomyInput } from './product-taxonomy';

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


/** Same bounded healing for the department/type fields (older writers or older rules). */
export async function healTaxonomyFields(limit = 5000) {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const updates: Record<string, unknown>[] = [];
  await client.browseObjects<ProductTaxonomyInput>({
    indexName,
    browseParams: { query: '', hitsPerPage: 1000, filters: OUTDATED_TAXONOMY, attributesToRetrieve: [...TAXONOMY_INPUT_ATTRIBUTES] },
    aggregator: (response) => {
      for (const hit of response.hits) if (updates.length < limit) updates.push({ objectID: hit.objectID, ...taxonomyFields(hit) });
    },
  });
  for (let i = 0; i < updates.length; i += 1000) {
    await client.partialUpdateObjects({ indexName, objects: updates.slice(i, i + 1000), createIfNotExists: false, waitForTasks: false });
  }
  return updates.length;
}
