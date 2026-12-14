import { queryOptions } from '@tanstack/react-query';
import { getCouponsAvailable } from './coupons.functions';

/** Whether any coupon is currently valid; decides if the header shows the Cupons link. */
export const couponsAvailableQuery = queryOptions({ queryKey: ['coupons-available'], queryFn: () => getCouponsAvailable(), staleTime: 5 * 60_000 });
