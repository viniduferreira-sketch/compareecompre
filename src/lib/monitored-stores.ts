import {storeSlug} from './store-pages';
export type PublicStoreIdentity = { name: string; logo_url: string | null; logo_background_color?: string | null; description: string | null };

export function storeHasProducts(count: number) { return Number.isFinite(count) && count > 0; }

/** Only the server's display-enabled public projection may create directory entries. */
export function monitoredStores(identities: Record<string, PublicStoreIdentity>, facets: Record<string, number>) {
  return Object.entries(identities).map(([searchName, store]) => ({
    searchName, name: store.name, logoUrl: store.logo_url, logoBackgroundColor: store.logo_background_color, description: store.description,
    count: facets[searchName] ?? 0,
    href: `/loja/${storeSlug(store.name)}`,
  })).filter(store => storeHasProducts(store.count)).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
}

/** Per store: fresh listed products, or all listed products when the store has none fresh (the listing's fallback). */
export function listedStoreCounts(fresh: Record<string, number>, withPhoto: Record<string, number>) {
  return Object.fromEntries(Object.entries(withPhoto).map(([store, count]) => [store, (fresh[store] ?? 0) > 0 ? fresh[store]! : count]));
}
