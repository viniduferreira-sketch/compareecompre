/** The coupons page is offered to visitors and search engines only while it has something to show. */
export const couponsPageIndexable = (activeCoupons: number, storeFilter?: string) => activeCoupons > 0 && !storeFilter;
export const couponsLinkVisible = (activeCoupons: number) => activeCoupons > 0;
