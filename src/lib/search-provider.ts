/**
 * Central switch for the product search engine.
 * "postgres" (default): every search reads the site's own database and nothing is sent to Algolia.
 * "algolia": the previous Algolia adapters run again (needs SEARCH_PROVIDER=algolia on the server,
 * VITE_SEARCH_PROVIDER=algolia for the pages, and the Algolia keys).
 */
export type SearchProvider = 'postgres' | 'algolia';

export function searchProvider(): SearchProvider {
  const server = typeof process !== 'undefined' ? process.env?.['SEARCH_PROVIDER'] : undefined;
  const value = server ?? import.meta.env['VITE_SEARCH_PROVIDER'];
  return value === 'algolia' ? 'algolia' : 'postgres';
}

export const algoliaEnabled = () => searchProvider() === 'algolia';

/**
 * Extra browse filter for routines that only want one partner's records. Algolia cannot filter by source
 * (it is not a facet there), so those routines filter in memory; the database can, and reads far fewer rows.
 */
export const sourceBrowseFilter = (source: string): { filters?: string } => (algoliaEnabled() ? {} : { filters: `source:"${source}"` });
