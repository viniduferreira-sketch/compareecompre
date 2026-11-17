import { getAlgoliaIndexingConfig } from './algolia-indexing.server';
import { listingFields, MISSING_LISTING_FIELDS } from './listing-fields';
import { OUTDATED_TAXONOMY, TAXONOMY_INPUT_ATTRIBUTES, taxonomyFields, type ProductTaxonomyInput } from './product-taxonomy';
import { storeMatches, type StoreControl } from './partner-stores';
import { ATTRIBUTE_INPUT_ATTRIBUTES, OUTDATED_ATTRIBUTES, attributeFields, groupUnion, normalizeSize, typeAttributeKeys, type AttributeInput } from './product-attributes';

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
type GroupHit = { objectID: string; group_key?: string; size?: unknown; attributes?: unknown; department?: string; site_type?: string; attr_present?: string[]; attr_tamanho?: unknown };
const ownSizeOf = (hit: GroupHit) => {
  const sheet = Array.isArray(hit.attributes) ? (hit.attributes as Array<{ name?: string; value?: string }>).find(a => /^tamanho$/i.test(String(a?.name ?? '')))?.value : undefined;
  return normalizeSize(hit.size) ?? normalizeSize(sheet);
};
/** Every record of a pending store product group gets the sizes of all its variants (counts follow product groups). */
export async function healGroupAttributes(maxGroups = 3000) {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const keys = new Set<string>();
  await client.browseObjects<GroupHit>({
    indexName,
    browseParams: { query: '', hitsPerPage: 1000, filters: 'attr_group_pending:true', attributesToRetrieve: ['group_key'] },
    aggregator: (response) => { for (const hit of response.hits) if (hit.group_key && keys.size < maxGroups) keys.add(hit.group_key); },
  });
  const list = [...keys];
  let updated = 0;
  for (let i = 0; i < list.length; i += 50) {
    const chunk = list.slice(i, i + 50);
    const members: GroupHit[] = [];
    await client.browseObjects<GroupHit>({
      indexName,
      browseParams: { query: '', hitsPerPage: 1000, filters: chunk.map(key => `group_key:${quoteFacet(key)}`).join(' OR '), attributesToRetrieve: ['group_key', 'size', 'attributes', 'department', 'site_type', 'attr_present'] },
      aggregator: (response) => { members.push(...response.hits); },
    });
    const sizes = new Map<string, string[]>();
    for (const hit of members) { const size = ownSizeOf(hit); if (size && hit.group_key) { const known = sizes.get(hit.group_key) ?? []; known.push(size); sizes.set(hit.group_key, known); } }
    const updates = members.map(hit => {
      const usesSize = typeAttributeKeys(hit.department, hit.site_type).includes('attr_tamanho');
      if (!usesSize) return { objectID: hit.objectID, attr_group_pending: false };
      const union = groupUnion(sizes.get(hit.group_key ?? '') ?? []);
      const present = new Set(hit.attr_present ?? []);
      if (union.length) present.add('attr_tamanho'); else present.delete('attr_tamanho');
      return { objectID: hit.objectID, attr_tamanho: union.length ? union : null, attr_present: [...present], attr_group_pending: false };
    });
    for (let j = 0; j < updates.length; j += 1000) await client.partialUpdateObjects({ indexName, objects: updates.slice(j, j + 1000), createIfNotExists: false, waitForTasks: false });
    updated += updates.length;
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
  const byGroup = new Map<string, string[]>();
  for (const record of pending) { const key = String(record['group_key']); byGroup.set(key, [...(byGroup.get(key) ?? []), ...((record['attr_tamanho'] as string[] | null) ?? [])]); }
  try {
    const { client, indexName } = getAlgoliaIndexingConfig();
    const { results } = await client.getObjects<{ objectID: string; group_key?: string; attr_tamanho?: unknown }>({ requests: pending.map(record => ({ indexName, objectID: record.objectID, attributesToRetrieve: ['group_key', 'attr_tamanho'] })) });
    for (const stored of results) {
      if (!stored?.group_key || !Array.isArray(stored.attr_tamanho)) continue;
      const known = byGroup.get(stored.group_key);
      if (known) known.push(...stored.attr_tamanho.filter((v): v is string => typeof v === 'string'));
    }
  } catch (error) {
    console.error('Group attribute lookup failed', error instanceof Error ? error.message : error);
  }
  return records.map(record => {
    if (record['attr_group_pending'] !== true) return record;
    const union = groupUnion(byGroup.get(String(record['group_key'])) ?? []);
    if (!union.length) return record;
    const present = new Set((record['attr_present'] as string[] | undefined) ?? []);
    present.add('attr_tamanho');
    return { ...record, attr_tamanho: union, attr_present: [...present] };
  });
}
