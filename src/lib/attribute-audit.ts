/** Attribute-loss counting and the admin summary per source (pure, shared by importers, admin and tests). */
import { ATTRIBUTES_VERSION, typeAttributeKeys } from './product-attributes';

export type AttributeSource = 'awin' | 'lomadee' | 'mercadolivre';
export const ATTRIBUTE_SOURCES: AttributeSource[] = ['awin', 'lomadee', 'mercadolivre'];
/** Share of a source's checked products that may lose their attributes before the panel warns. */
export const ATTRIBUTE_LOSS_ALERT = 0.05;
type IndexRecord = Record<string, unknown> & { objectID: string };
const present = (record: Record<string, unknown> | null | undefined) => Array.isArray(record?.['attr_present']) && (record!['attr_present'] as unknown[]).length > 0;

/** Pure counting (exported for tests): checked = records whose type has filters; lost = had attributes before, none now. */
export function countAttributeLoss(records: IndexRecord[], stored: Map<string, Record<string, unknown>>) {
  let checked = 0, withoutAttributes = 0, lost = 0;
  const examples: Array<{ objectID: string; title: string }> = [];
  for (const record of records) {
    if (!typeAttributeKeys(record['department'] as string, record['site_type'] as string).length) continue;
    checked++;
    const written = record['attributes_version'] === ATTRIBUTES_VERSION && present(record);
    if (written) continue;
    withoutAttributes++;
    // A record written without the attribute fields at all also counts as lost when the index had them.
    if (present(stored.get(record.objectID))) {
      lost++;
      if (examples.length < 5) examples.push({ objectID: record.objectID, title: String(record['title'] ?? '').slice(0, 120) });
    }
  }
  return { checked, without_attributes: withoutAttributes, lost, lost_examples: examples };
}


export type AttributeCheckRow = { source: string; import_id: string | null; checked: number; without_attributes: number; lost: number; lost_examples: unknown; created_at: string };
/** Per source: the latest import (all its batches; a Mercado Livre sync is one row) and the last seven days. */
export function summarizeAttributeChecks(rows: AttributeCheckRow[], now = Date.now()) {
  return ATTRIBUTE_SOURCES.map(source => {
    const own = rows.filter(row => row.source === source).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const latest = own[0];
    const run = !latest ? [] : latest.import_id ? own.filter(row => row.import_id === latest.import_id) : [latest];
    const sum = (list: AttributeCheckRow[]) => {
      const checked = list.reduce((n, r) => n + r.checked, 0), lost = list.reduce((n, r) => n + r.lost, 0), without = list.reduce((n, r) => n + r.without_attributes, 0);
      return { checked, lost, withoutAttributes: without, lostShare: checked ? lost / checked : 0 };
    };
    const week = own.filter(row => now - Date.parse(row.created_at) <= 7 * 86_400_000);
    const last = sum(run);
    const examples = run.flatMap(row => Array.isArray(row.lost_examples) ? row.lost_examples as Array<{ objectID: string; title: string }> : []).slice(0, 5);
    return { source, latestAt: latest?.created_at ?? null, latest: last, week: sum(week), examples, alert: last.checked > 0 && last.lostShare > ATTRIBUTE_LOSS_ALERT };
  });
}
