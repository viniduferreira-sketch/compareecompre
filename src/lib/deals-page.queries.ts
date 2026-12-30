import { queryOptions } from '@tanstack/react-query';
import { categoryBySlug } from './category-pages';
import { DEALS_MIN_DISCOUNT, DEALS_MIN_PRICE, DEALS_PAGE_SIZE, orderCatalog, type CatalogSearch } from './catalog-pages';
import { fetchListing } from './listing-search.queries';

export const DEALS_BASE_FILTER = `price >= ${DEALS_MIN_PRICE} AND discountPercent >= ${DEALS_MIN_DISCOUNT}`;
/** One bounded page plus zero-hit count queries; never scan the catalog on SSR. */
export const dealsPageQuery = (search: CatalogSearch) => queryOptions({
  queryKey: ['paged-public-deals', search], staleTime: 300000,
  queryFn: async () => {
    const department = search.categoria ? categoryBySlug(search.categoria)?.name ?? null : null;
    const result = await fetchListing({
      scope: { baseFilters: DEALS_BASE_FILTER, department, deals: true },
      search, pageSize: DEALS_PAGE_SIZE, sort: search.ordem === 'menor-preco' ? 'price_asc' : 'relevance',
    });
    const order = search.ordem ?? 'maior-desconto';
    const ordered = order === 'maior-desconto' ? orderCatalog(result.hits, order).map(hit => result.offers[result.hits.indexOf(hit)]!) : result.offers;
    return { ...result, offers: ordered, paging: { total: result.total, limit: DEALS_PAGE_SIZE, offset: (result.page - 1) * DEALS_PAGE_SIZE } };
  },
});
