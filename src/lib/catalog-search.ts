import { createIsomorphicFn } from '@tanstack/react-start';
import { catalogSearch } from './catalog-search.functions';
import { toCatalogRequest, type CatalogRequest, type CatalogResponse } from './catalog-filter';

const execute = createIsomorphicFn()
  .server(async (requests: CatalogRequest[]): Promise<Array<CatalogResponse<unknown>>> => {
    const [{ runCatalogRequests }, { internalCatalogRequests, publicCatalogResults }] = await Promise.all([import('./catalog-search.server'), import('./public-catalog')]);
    // Server render: the same public boundary as the browser path, so embedded page data never carries partner details.
    return publicCatalogResults(await runCatalogRequests<unknown>(internalCatalogRequests(requests)));
  })
  .client(async (requests: CatalogRequest[]): Promise<Array<CatalogResponse<unknown>>> => (await catalogSearch({ data: { requests } })).results as Array<CatalogResponse<unknown>>);

/** Product search in the site's own database, with the request and response shapes the listings already use. */
export async function catalogSearchForHits<T>(input: { requests: Array<Record<string, unknown>> }): Promise<{ results: Array<CatalogResponse<T>> }> {
  if (!input.requests.length) return { results: [] };
  return { results: await execute(input.requests.map(toCatalogRequest)) as Array<CatalogResponse<T>> };
}
