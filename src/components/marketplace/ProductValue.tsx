import { useQuery } from '@tanstack/react-query';
import { getComparedOffers } from '@/lib/product-comparison.functions';
import { COMPARISON_CACHE_MS } from '@/lib/product-comparison';
import { purchaseValue } from '@/lib/product-insights';
import { formatBRL } from './OfferCard';

export function ProductValue({ product }: { product: { comparisonKey?: string | null; price: number | null; store: string } }) {
  const key = product.comparisonKey;
  const { data: offers = [] } = useQuery({ queryKey: ['compare-offers-exact', key], queryFn: () => key ? getComparedOffers({ data: { key } }) : Promise.resolve([]), enabled: Boolean(key), staleTime: COMPARISON_CACHE_MS, refetchOnWindowFocus: false });
  const value = purchaseValue(product.price, product.store, offers);
  if (!value) return null;
  return <p className="mt-3 text-xs font-medium text-savings">{value.label}: {formatBRL(value.price)}{offers.length >= 2 ? '. Veja as ofertas comparadas abaixo.' : '.'}</p>;
}