import { queryOptions } from '@tanstack/react-query';
import { getPublicStores } from './partner-stores.functions';
import type { PublicStoreIdentity } from './monitored-stores';

/** Display-enabled public store identities (name, logo, description); shared cache for store pages and logos. */
export const publicStorePagesQuery = () => queryOptions({ queryKey: ['public-store-pages'], queryFn: () => getPublicStores(), staleTime: 60000 });

const normalize = (name: string) => name.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Logo registered for a store (matched by feed merchant name or display name), the same one Lojas monitoradas shows. */
export function registeredStoreLogo(identities: Record<string, PublicStoreIdentity> | undefined, store: string) {
  if (!identities) return null;
  const key = normalize(store);
  const match = identities[store] ?? Object.entries(identities).find(([merchant, identity]) => normalize(merchant) === key || normalize(identity.name) === key)?.[1];
  return match?.logo_url || null;
}
