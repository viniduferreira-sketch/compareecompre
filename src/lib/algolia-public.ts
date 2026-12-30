import { catalogSearchForHits } from './catalog-search';
import { algoliaEnabled } from './search-provider';
import type { CatalogResponse } from './catalog-filter';

type Search = { requests: Array<Record<string, unknown>> };

/**
 * Public product search client. With the default provider (PostgreSQL) it never loads or calls Algolia,
 * even when the old keys are still configured; the Algolia client is only imported when the provider flag asks for it.
 */
export function publicSearchClient(applicationId?: string, apiKey?: string) {
  return {
    async searchForHits<T>(input: Search): Promise<{ results: Array<CatalogResponse<T>> }> {
      if (!algoliaEnabled() || !applicationId || !apiKey) return catalogSearchForHits<T>(input);
      const [{ liteClient }, { createFetchRequester }] = await Promise.all([import('algoliasearch/lite'), import('@algolia/requester-fetch')]);
      const client = liteClient(applicationId, apiKey, { requester: createFetchRequester() });
      const { results } = await client.searchForHits<T>(input as never);
      return { results: results as unknown as Array<CatalogResponse<T>> };
    },
  };
}

/** Keys for the optional Algolia provider; both empty with the default provider. */
export function publicSearchKeys() {
  if (!algoliaEnabled()) return { app: undefined, key: undefined };
  return { app: import.meta.env['VITE_LOVABLE_CONNECTOR_ALGOLIA_APPLICATION_ID'] as string | undefined, key: import.meta.env['VITE_LOVABLE_CONNECTOR_ALGOLIA_PUBLIC_API_KEY'] as string | undefined };
}

/** One product by exact id (any status), or null. Same record shape as a search hit. */
export async function getPublicProduct<T>(id: string, indexName: string): Promise<T | null> {
  const { app, key } = publicSearchKeys();
  if (algoliaEnabled() && app && key) {
    const response = await fetch(`https://${app}-dsn.algolia.net/1/indexes/${indexName}/${encodeURIComponent(id)}`, { headers: { 'X-Algolia-Application-Id': app, 'X-Algolia-API-Key': key } });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Produto indisponível.');
    return response.json() as Promise<T>;
  }
  const { results } = await catalogSearchForHits<T>({ requests: [{ indexName, query: '', filters: `objectID:${JSON.stringify(id)}`, distinct: false, hitsPerPage: 1 }] });
  return results[0]?.hits[0] ?? null;
}
