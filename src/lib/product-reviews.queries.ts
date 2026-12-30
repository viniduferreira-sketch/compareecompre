import { queryOptions } from '@tanstack/react-query';
import { listAdminReviews, listProductReviews, listReviewStats } from './product-reviews.functions';

export const productReviewsQuery = (productId: string) => queryOptions({ queryKey: ['product-reviews', 'product', productId], queryFn: () => listProductReviews({ data: { productId } }), staleTime: 60000 });
/** One request per list of cards; the key ignores the order of the cards. */
export const reviewStatsQuery = (ids: string[]) => {
  const sorted = [...new Set(ids)].sort().slice(0, 100);
  return queryOptions({ queryKey: ['product-reviews', 'stats', sorted.join('|')], queryFn: () => listReviewStats({ data: { ids: sorted } }), staleTime: 300000, enabled: sorted.length > 0 });
};
export const adminReviewsQuery = (status: 'pending' | 'approved') => queryOptions({ queryKey: ['admin', 'product-reviews', status], queryFn: () => listAdminReviews({ data: { status } }) });
