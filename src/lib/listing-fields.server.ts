import { getAlgoliaIndexingConfig } from './algolia-indexing.server';
import { listingFields, MISSING_LISTING_FIELDS } from './listing-fields';
import { OUTDATED_TAXONOMY, TAXONOMY_INPUT_ATTRIBUTES, taxonomyFields, type ProductTaxonomyInput } from './product-taxonomy';
import { storeMatches, type StoreControl } from './partner-stores';
import { ATTRIBUTE_INPUT_ATTRIBUTES, OUTDATED_ATTRIBUTES, attributeFields, mergeGroupAttributes, typeAttributeKeys, type AttributeInput } from './product-attributes';

type TaxonomyHit = ProductTaxonomyInput & { objectID: string; medicine?: boolean; source?: string; merchant_id?: string; organizationId?: string };
/** Partial update for one record: new taxonomy plus the site_hidden change a medicine flag implies. */
export function taxonomyUpdate(hit: TaxonomyHit, stores?: StoreControl[]): Record<string, unknown> {
  const taxonomy = taxonomyFields(hit);
  // A new type brings its own attribute filters, so they are recomputed with the taxonomy.
  const fields = { ...taxonomy, ...attributeFields({ ...(hit as AttributeInput), objectID: hit.objectID }, taxonomy.department, taxonomy.site_type) };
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
    browseParams: { query: '', hitsPerPage: 1000, filters: OUTDATED_TAXONOMY, attributesToRetrieve: [...TAXONOMY_INPUT_ATTRIBUTES, ...ATTRIBUTE_INPUT_ATTRIBUTES, 'medicine', 'source', 'merchant_id', 'organizationId'] },
    aggregator: (response) => {
      for (const hit of response.hits) if (updates.length < limit) updates.push(taxonomyUpdate(hit, stores));
    },
  });
  for (let i = 0; i < updates.length; i += 1000) {
    await client.partialUpdateObjects({ indexName, objects: updates.slice(i, i + 1000), createIfNotExists: false, waitForTasks: false });
  }
  return updates.length;
}


type AttributeHit = AttributeInput & { objectID: string; department?: string; site_type?: string };
/** Bounded healing of the attr_* fields for records written under older attribute rules (or none). */
export async function healAttributeFields(limit = 5000) {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const updates: Record<string, unknown>[] = [];
  await client.browseObjects<AttributeHit>({
    indexName,
    browseParams: { query: '', hitsPerPage: 1000, filters: OUTDATED_ATTRIBUTES, attributesToRetrieve: [...ATTRIBUTE_INPUT_ATTRIBUTES, 'department', 'site_type'] },
    aggregator: (response) => {
      for (const hit of response.hits) if (updates.length < limit && hit.department && hit.site_type) updates.push({ objectID: hit.objectID, ...attributeFields(hit, hit.department, hit.site_type) });
    },
  });
  for (let i = 0; i < updates.length; i += 1000) {
    await client.partialUpdateObjects({ indexName, objects: updates.slice(i, i + 1000), createIfNotExists: false, waitForTasks: false });
  }
  return updates.length;
}

const quoteFacet = (value: string) => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
/** Every record of a pending store product group gets the attribute values of all its variants (counts follow product groups). */
export async function healGroupAttributes(maxGroups = 3000) {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const keys = new Set<string>();
  await client.browseObjects<{ objectID: string; group_key?: string }>({
    indexName,
    browseParams: { query: '', hitsPerPage: 1000, filters: 'attr_group_pending:true', attributesToRetrieve: ['group_key'] },
    aggregator: (response) => { for (const hit of response.hits) if (hit.group_key && keys.size < maxGroups) keys.add(hit.group_key); },
  });
  const list = [...keys];
  let updated = 0;
  for (let i = 0; i < list.length; i += 50) {
    const chunk = list.slice(i, i + 50);
    const members: AttributeHit[] = [];
    await client.browseObjects<AttributeHit>({
      indexName,
      browseParams: { query: '', hitsPerPage: 1000, filters: chunk.map(key => `group_key:${quoteFacet(key)}`).join(' OR '), attributesToRetrieve: [...ATTRIBUTE_INPUT_ATTRIBUTES, 'department', 'site_type'] },
      aggregator: (response) => { members.push(...response.hits); },
    });
    // Recomputed from each variant's own data, so values of removed variants drop out.
    const merged = mergeGroupAttributes(members.map(hit => ({ group: String(hit.group_key), keys: typeAttributeKeys(hit.department, hit.site_type), fields: { objectID: hit.objectID, ...attributeFields(hit, hit.department ?? '', hit.site_type ?? '') } })));
    for (let j = 0; j < merged.length; j += 1000) await client.partialUpdateObjects({ indexName, objects: merged.slice(j, j + 1000), createIfNotExists: false, waitForTasks: false });
    updated += merged.length;
  }
  return updated;
}

/**
 * Import writers replace whole records: keep the group's known sizes (already on the stored record) and add the
 * sizes of the batch, so size counts stay right between the importer and the next group heal.
 */
export async function preserveGroupAttributes<T extends Record<string, unknown> & { objectID: string }>(records: T[]): Promise<T[]> {
  const pending = records.filter(record => record['attr_group_pending'] === true);
  if (!pending.length) return records;
  const keysOf = (record: Record<string, unknown>) => typeAttributeKeys(record['department'] as string, record['site_type'] as string);
  const stored = new Map<string, Record<string, unknown>>();
  try {
    const { client, indexName } = getAlgoliaIndexingConfig();
    const { results } = await client.getObjects<Record<string, unknown> & { objectID: string }>({ requests: pending.map(record => ({ indexName, objectID: record.objectID, attributesToRetrieve: ['group_key', ...keysOf(record)] })) });
    for (const hit of results) if (hit?.objectID) stored.set(hit.objectID, hit);
  } catch (error) {
    console.error('Group attribute lookup failed', error instanceof Error ? error.message : error);
  }
  // Stored values already hold the rest of the group; the batch adds its own variants.
  const entries = pending.flatMap(record => {
    const group = String(record['group_key']);
    const own = { group, keys: keysOf(record), fields: record as Record<string, unknown> };
    const old = stored.get(record.objectID);
    return old && old['group_key'] === group ? [own, { group, keys: own.keys, fields: old }] : [own];
  });
  const merged = mergeGroupAttributes(entries);
  const byId = new Map<string, Record<string, unknown>>();
  merged.forEach((fields, index) => { const entry = entries[index]!; if (entry.fields === stored.get(String(entry.fields['objectID']))) return; byId.set(String(fields['objectID']), fields); });
  return records.map(record => {
    const fields = byId.get(record.objectID);
    // Still pending: the scheduled heal recomputes the whole group from every variant.
    return fields ? { ...record, ...fields, attr_group_pending: true } as T : record;
  });
}
