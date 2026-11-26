import { getAlgoliaIndexingConfig } from "./algolia-indexing.server";
import { calculatePopularity, isSharedVariantGroup, productGroupId, sizeGroupTitles, POPULARITY_INDEX_SETTINGS, type PopularityRecord } from "./popularity";
import { storeMatches } from "./partner-stores";
import { comparisonKey, comparisonVariant } from './product-comparison';
import { classifyStoreProduct } from './store-product-filters';

export async function readPopularityClicks() {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const result = await db.rpc("product_click_counts_30d");
  if (result.error) throw new Error("Não foi possível ler os cliques para popularidade.");
  const counts = new Map((result.data ?? []).map((r) => [r.offer_id, Number(r.clicks)]));
  return { counts, total: [...counts.values()].reduce((sum, n) => sum + n, 0) };
}

export async function enrichPopularity<T extends PopularityRecord>(records: T[]) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const [clicks, stores] = await Promise.all([readPopularityClicks(), db.from("partner_stores").select("network,external_id,merchant_name,import_enabled,display_enabled,group_variants")]);
  if (stores.error) throw new Error("Não foi possível ler o agrupamento das lojas.");
  return records.map((record) => ({ ...record,
    ...classifyStoreProduct(record),
    comparison_variant: record.comparison_variant ?? comparisonVariant(Array.isArray(record.attributes) ? record.attributes : []),
    comparison_key: comparisonKey({ ...record, comparison_variant: record.comparison_variant ?? comparisonVariant(Array.isArray(record.attributes) ? record.attributes : []) }),
    popularity_score: calculatePopularity(record, clicks.counts.get(record.objectID) ?? 0, clicks.total),
    group_key: (() => {
      const store = stores.data?.find((store) => storeMatches(store, { ...record, merchant_id: record.merchant_id ?? record.merchantId }));
      return productGroupId(store ? { ...record, store: store.external_id } : record, store ? store.group_variants : true);
    })(),
  }));
}

type SizeGroupRecord = { objectID: string; source?: string; title?: string; size?: string | null; group_key?: string; status?: string; grouped_title?: string | null };

/**
 * Sets grouped_title (name without the size number) on records whose title-size group has
 * two or more active offers, and clears it otherwise. Records passed in are returned with the
 * value applied (caller persists them); other stored members whose value changes are patched
 * in the database and the search index right away. Never touches titles, links or visibility.
 */
export async function applySizeGroupTitles<T extends SizeGroupRecord>(records: T[]): Promise<T[]> {
  const keys = [...new Set(records.flatMap((record) => isSharedVariantGroup(record.group_key) ? [record.group_key!] : []))];
  const stored: SizeGroupRecord[] = [];
  if (keys.length) {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const members = await db.rpc("catalog_size_group_members", { _keys: keys });
    if (members.error) throw new Error("Não foi possível ler os grupos de tamanho.");
    stored.push(...(members.data ?? []).map((row) => ({ objectID: row.object_id, source: row.source, title: row.title ?? undefined, size: row.size, group_key: row.group_key ?? undefined, status: row.status ?? undefined, grouped_title: row.grouped_title })));
  }
  const incoming = new Set(records.map((record) => record.objectID));
  const titles = sizeGroupTitles([...records, ...stored.filter((member) => !incoming.has(member.objectID))]);
  const outside = stored.filter((member) => !incoming.has(member.objectID) && (titles.get(member.objectID) ?? null) !== (member.grouped_title ?? null))
    .map((member) => ({ objectID: member.objectID, source: member.source!, grouped_title: titles.get(member.objectID) ?? null }));
  await saveSizeGroupTitles(outside);
  return records.map((record) => {
    const { grouped_title: _previous, ...rest } = record;
    const value = titles.get(record.objectID) ?? null;
    return (value ? { ...rest, grouped_title: value } : rest) as T;
  });
}

export async function saveSizeGroupTitles(updates: Array<{ objectID: string; source: string; grouped_title: string | null }>) {
  if (!updates.length) return;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const saved = await db.rpc("patch_catalog_grouped_titles", { _updates: updates });
  if (saved.error) throw new Error("Não foi possível salvar o nome dos grupos de tamanho.");
  const { client, indexName } = getAlgoliaIndexingConfig();
  await client.partialUpdateObjects({ indexName, objects: updates.map(({ objectID, grouped_title }) => ({ objectID, grouped_title })), createIfNotExists: false, waitForTasks: true });
}

export async function configurePopularityIndex() {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const ranking = await client.setSettings({ indexName, indexSettings: { customRanking: POPULARITY_INDEX_SETTINGS.customRanking } });
  await client.waitForTask({ indexName, taskID: ranking.taskID });
  const grouping = await client.setSettings({ indexName, indexSettings: { attributeForDistinct: POPULARITY_INDEX_SETTINGS.attributeForDistinct, distinct: 1 } });
  await client.waitForTask({ indexName, taskID: grouping.taskID });
}

/** One bounded cursor page. Recalculation changes only popularity_score, never visibility/links/dates. */
export async function recalculatePopularityPage(cursor?: string) {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const clicks = await readPopularityClicks();
  const page = await client.browse<PopularityRecord>({ indexName, browseParams: {
    hitsPerPage: 500, ...(cursor ? { cursor } : {}),
  } });
  const updates = page.hits.map((record) => ({ objectID: record.objectID,
    popularity_score: calculatePopularity(record, clicks.counts.get(record.objectID) ?? 0, clicks.total),
  }));
  if (updates.length) {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const saved = await db.rpc("patch_catalog_popularity", { _updates: updates });
    if (saved.error) throw new Error("Não foi possível persistir a popularidade.");
    await client.partialUpdateObjects({ indexName, objects: updates, createIfNotExists: false, waitForTasks: true });
  }
  const distribution: Record<string, number> = {};
  for (const u of updates) {
    const bucket = u.popularity_score === 100 ? "100" : `${Math.floor(u.popularity_score / 10) * 10}–${Math.floor(u.popularity_score / 10) * 10 + 9}`;
    distribution[bucket] = (distribution[bucket] ?? 0) + 1;
  }
  return { updated: updates.length, cursor: page.cursor ?? null, distribution };
}