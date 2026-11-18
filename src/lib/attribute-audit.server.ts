/**
 * Attribute-loss check for every partner import: before a batch is written, compares each record of a type
 * with attribute filters against what the index already holds, and stores the counts per source/batch.
 * A failure here is logged and never blocks the import.
 */
import { typeAttributeKeys } from './product-attributes';
import { countAttributeLoss, type AttributeSource } from './attribute-audit';
import { getAlgoliaIndexingConfig } from './algolia-indexing.server';

type IndexRecord = Record<string, unknown> & { objectID: string };
export async function recordAttributeLoss(source: AttributeSource, records: IndexRecord[], meta: { importId?: string | null; batch?: number } = {}) {
  try {
    const candidates = records.filter(record => typeAttributeKeys(record['department'] as string, record['site_type'] as string).length);
    const stored = new Map<string, Record<string, unknown>>();
    const { client, indexName } = getAlgoliaIndexingConfig();
    for (let i = 0; i < candidates.length; i += 1000) {
      const { results } = await client.getObjects<IndexRecord>({ requests: candidates.slice(i, i + 1000).map(record => ({ indexName, objectID: record.objectID, attributesToRetrieve: ['attr_present'] })) });
      for (const hit of results) if (hit?.objectID) stored.set(hit.objectID, hit);
    }
    const counts = countAttributeLoss(records, stored);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('import_attribute_checks').insert({ source, import_id: meta.importId ?? null, batch: meta.batch ?? 0, ...counts });
    if (error) console.error('Attribute check save failed', error.message);
    return counts;
  } catch (error) {
    console.error('Attribute check failed', error instanceof Error ? error.message : error);
    return null;
  }
}
