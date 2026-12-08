import { lomadeeRequests } from "./lomadee-client.server";
import { getAlgoliaIndexingConfig } from "./algolia-indexing.server";
import { algoliaEnabled } from "./search-provider";
import type { LomadeeBrand } from "./lomadee-catalog";
import { storeMatches, type StoreControl } from "./partner-stores";
import { productGroupId, type PopularityRecord } from "./popularity";
import { applySizeGroupTitles, saveSizeGroupTitles } from "./popularity.server";

/** Updates only grouping keys, never imports, visibility, prices or affiliate links. */
export async function groupingPage(store: StoreControl & { group_variants: boolean }, cursor?: string) {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const page = await client.browse<PopularityRecord & { merchant_id?: string; organizationId?: string; grouped_title?: string | null }>({ indexName, browseParams: cursor ? { cursor } : { hitsPerPage: 500 } });
  const matching = page.hits.filter((record) => storeMatches(store, record));
  const updates = matching.map((record) => ({ objectID: record.objectID, group_key: productGroupId({ ...record, store: store.external_id }, store.group_variants) }));
  if (updates.length) {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const saved = await db.rpc("patch_store_groups", { _updates: updates, _network: store.network });
    if (saved.error) throw new Error(`Falha ao salvar agrupamento: ${saved.error.code} ${saved.error.message}`);
    await client.partialUpdateObjects({ indexName, objects: updates, createIfNotExists: false, waitForTasks: true });
    // Shared names without the size number follow the new keys; stored group members are patched too.
    const keyed = matching.map((record, index) => ({ ...record, source: record.source ?? store.network, group_key: updates[index]!.group_key }));
    const named = await applySizeGroupTitles(keyed);
    await saveSizeGroupTitles(named.flatMap((record, index) => (record.grouped_title ?? null) !== (keyed[index]!.grouped_title ?? null)
      ? [{ objectID: record.objectID, source: record.source, grouped_title: record.grouped_title ?? null }] : []));
  }
  return { count: updates.length, cursor: page.cursor ?? null };
}

export async function readNetworkStores() {
  const requests = lomadeeRequests(30);
  const brands: Array<LomadeeBrand & { id: string; description?: string }> = [];
  for (let page = 1; page <= 30; page++) {
    const response = await requests.call<{ data?: Array<LomadeeBrand & { id: string; description?: string }>; meta?: { totalPages?: number }; pagination?: { totalPages?: number } }>(`/affiliate/brands?limit=20&page=${page}`);
    brands.push(...response.data ?? []);
    const pages = response.meta?.totalPages ?? response.pagination?.totalPages;
    if (pages ? page >= pages : (response.data ?? []).length < 20) return brands;
  }
  throw new Error("A leitura da rede ultrapassou 30 páginas; nenhum cadastro foi atualizado.");
}

export async function readStoreCounts() {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const counts: Record<string, number> = {};
  if (!algoliaEnabled()) {
    // One grouped count per partner instead of walking every record.
    for (const source of ["awin", "lomadee", "mercadolivre"]) {
      const result = await client.searchSingleIndex({ indexName, searchParams: { query: "", hitsPerPage: 0, distinct: false, facets: ["store"], maxValuesPerFacet: 1000, filters: `source:"${source}"` } });
      for (const [store, count] of Object.entries(result.facets?.["store"] ?? {})) counts[`${source}:${store}`] = count;
    }
    return counts;
  }
  await client.browseObjects<{ source?: string; store?: string }>({ indexName, browseParams: { attributesToRetrieve: ["source", "store"], hitsPerPage: 1000 }, aggregator: (batch) => { for (const record of batch.hits) { const key = `${record.source ?? "legacy"}:${record.store ?? ""}`; counts[key] = (counts[key] ?? 0) + 1; } } });
  return counts;
}

export async function visibilityPage(store: StoreControl, cursor: string | undefined, preview: boolean) {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const response = await client.browse<{ objectID: string; source?: string; store?: string; merchant_id?: string; organizationId?: string; medicine?: boolean }>({ indexName, browseParams: cursor ? { cursor } : { hitsPerPage: 500, attributesToRetrieve: ["objectID", "source", "store", "merchant_id", "organizationId", "medicine"] } });
  // Showing a store never shows its medicines: they stay hidden whatever the store setting.
  const ids = response.hits.filter((record) => storeMatches(store, record) && !(store.display_enabled && record.medicine === true)).map((record) => record.objectID);
  if (!preview) {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    if (ids.length) {
      const saved = await db.rpc("patch_store_display", { _ids: ids, _network: store.network, _hidden: !store.display_enabled });
      if (saved.error) throw new Error(`Falha ao marcar visibilidade: ${saved.error.code} ${saved.error.message}`);
      await client.partialUpdateObjects({ indexName, objects: ids.map((objectID) => ({ objectID, site_hidden: !store.display_enabled })), createIfNotExists: false, waitForTasks: true });
    }
  }
  return { count: ids.length, cursor: response.cursor ?? null };
}

export async function ensureDisplayFacet() {
  const { client, indexName } = getAlgoliaIndexingConfig();
  const settings = await client.getSettings({ indexName });
  for (const name of [indexName, ...(settings.replicas ?? [])]) {
    const current = await client.getSettings({ indexName: name });
    const facets = [...new Set([...(current.attributesForFaceting ?? []), "filterOnly(site_hidden)"])];
    if (facets.length === current.attributesForFaceting?.length) continue;
    const result = await client.setSettings({ indexName: name, indexSettings: { attributesForFaceting: facets } });
    await client.waitForTask({ indexName: name, taskID: result.taskID });
  }
}