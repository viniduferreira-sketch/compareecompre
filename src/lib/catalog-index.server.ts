import type { Json } from '@/integrations/supabase/types';
import { parseFacetFilters, parseFilters, toCatalogRequest, type FilterNode } from './catalog-filter';
import { runCatalogRequests } from './catalog-search.server';

/**
 * PostgreSQL stand-in for the search-index client the importers and maintenance routines were written against.
 * Every read and write goes to public.partner_catalog (the search tables follow it by trigger); nothing reaches Algolia.
 */
type Row = Record<string, unknown> & { objectID: string };
type BrowseParams = { cursor?: string; filters?: string; facetFilters?: unknown; attributesToRetrieve?: string[]; hitsPerPage?: number };
type BrowseState = { after: string | null; where: FilterNode | null; attrs: string[] | null; limit: number };

const admin = async () => (await import('@/integrations/supabase/client.server')).supabaseAdmin;
const done = { taskID: 0, objectIDs: [] as string[] };

async function browsePage<T>(params: BrowseParams = {}): Promise<{ hits: Array<T & { objectID: string }>; cursor?: string }> {
  let state: BrowseState;
  if (params.cursor) {
    if (!params.cursor.startsWith('{')) throw new Error('Continuação de leitura inválida: reinicie a operação.');
    state = JSON.parse(params.cursor) as BrowseState;
  }
  else {
    const parts = [parseFilters(params.filters), parseFacetFilters(params.facetFilters)].filter((part): part is FilterNode => part !== undefined);
    state = {
      after: null, where: parts.length > 1 ? { and: parts } : parts[0] ?? null,
      attrs: params.attributesToRetrieve?.length && !params.attributesToRetrieve.includes('*') ? params.attributesToRetrieve : null,
      limit: Math.max(1, Math.min(1000, params.hitsPerPage ?? 1000)),
    };
  }
  const db = await admin();
  const { data, error } = await db.rpc('catalog_browse', { _where: state.where as unknown as Json, _after: state.after as string, _limit: state.limit, _attrs: state.attrs as string[] });
  if (error) throw new Error(`Falha ao ler o catálogo: ${error.code} ${error.message}`);
  const page = (data ?? {}) as { hits?: Array<T & { objectID: string }>; last?: string | null; count?: number };
  const hits = page.hits ?? [];
  return { hits, ...(page.last && (page.count ?? 0) >= state.limit ? { cursor: JSON.stringify({ ...state, after: page.last }) } : {}) };
}

async function readRecords(ids: string[]) {
  const db = await admin();
  const found = new Map<string, Row>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from('partner_catalog').select('object_id, record').in('object_id', ids.slice(i, i + 200));
    if (error) throw new Error(`Falha ao ler o catálogo: ${error.code} ${error.message}`);
    for (const row of data ?? []) found.set(row.object_id, { ...(row.record as Record<string, unknown>), objectID: row.object_id });
  }
  return found;
}

export const postgresIndexClient = {
  async browse<T>(input: { browseParams?: BrowseParams }) { return browsePage<T>(input.browseParams); },
  async browseObjects<T>(input: { browseParams?: BrowseParams; aggregator: (response: { hits: Array<T & { objectID: string }>; cursor?: string }) => unknown }) {
    let params: BrowseParams = input.browseParams ?? {};
    for (;;) {
      const page = await browsePage<T>(params);
      await input.aggregator(page);
      if (!page.cursor) return page;
      params = { cursor: page.cursor };
    }
  },
  async getObject<T>(input: { objectID: string }) {
    const record = (await readRecords([input.objectID])).get(input.objectID);
    if (!record) throw Object.assign(new Error('ObjectID does not exist'), { status: 404, name: 'ApiError' });
    return record as unknown as T;
  },
  async getObjects<T>(input: { requests: Array<{ objectID: string }> }) {
    const found = await readRecords(input.requests.map(request => request.objectID));
    return { results: input.requests.map(request => (found.get(request.objectID) ?? null) as T | null) };
  },
  async searchSingleIndex<T>(input: { indexName: string; searchParams?: Record<string, unknown> }) {
    const [result] = await runCatalogRequests<T>([toCatalogRequest({ indexName: input.indexName, ...(input.searchParams ?? {}) })], { privileged: true });
    if (!result) throw new Error('A busca não retornou resultados.');
    return result;
  },
  /** Full records: written as rows of the partner catalogue (source defaults to Mercado Livre, the only writer without its own row writer). */
  async saveObjects(input: { objects: Array<Record<string, unknown>> }) {
    const db = await admin();
    const now = new Date().toISOString();
    for (let i = 0; i < input.objects.length; i += 200) {
      const rows = input.objects.slice(i, i + 200).flatMap(object => {
        const id = typeof object['objectID'] === 'string' ? object['objectID'] : '';
        if (!id) return [];
        const synced = typeof object['last_synced_at'] === 'string' && Number.isFinite(Date.parse(object['last_synced_at'])) ? object['last_synced_at'] : now;
        return [{ object_id: id, source: typeof object['source'] === 'string' && object['source'] ? object['source'] : 'mercadolivre', record: object as never, last_synced_at: synced }];
      });
      if (!rows.length) continue;
      const { error } = await db.from('partner_catalog').upsert(rows, { onConflict: 'object_id' });
      if (error) throw new Error(`Falha ao gravar o catálogo: ${error.code} ${error.message}`);
    }
    return [done];
  },
  /** Partial changes merged into stored records; ids that are not in the catalogue are ignored. */
  async partialUpdateObjects(input: { objects: Array<Record<string, unknown>> }) {
    const db = await admin();
    // Small batches: each changed row also refreshes its search and comparison rows inside the same database call.
    for (let i = 0; i < input.objects.length; i += 200) {
      const { error } = await db.rpc('patch_catalog_records', { _updates: input.objects.slice(i, i + 200) as Json });
      if (error) throw new Error(`Falha ao atualizar o catálogo: ${error.code} ${error.message}`);
    }
    return [done];
  },
  // Index settings do not exist in the database: ranking, grouping and filters are part of the search function.
  async getSettings() { return { attributesForFaceting: [] as string[], replicas: [] as string[] }; },
  async setSettings() { return done; },
  async waitForTask() { return done; },
};
