import { queryOptions } from '@tanstack/react-query';
import { getPriceDrops } from './price-drops.functions';

/** Same public, validated recent-drop data used by the homepage and store strip. */
export const recentDropIdsQuery = () => queryOptions({
  queryKey: ['recent-drop-filter-ids-7d'], staleTime: 300_000,
  queryFn: async () => (await getPriceDrops()).map(drop => drop.id),
});