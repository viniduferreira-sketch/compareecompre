export type ProductSummaryInput = {
  price: number | null;
  store: string;
  /** Exact-match offers of the same product in partner stores (empty when only this store has it). */
  offers: Array<{ store: string; price: number }>;
  priceHistory: Array<{ date: string; price: number }>;
  lastSyncedAt?: string | null | undefined;
};

const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

/**
 * Short paragraph written only from our own records: today's price, how many partner stores were compared,
 * the lowest price ever registered and the last verification date. A fact we do not hold is left out, never assumed.
 */
export function productPriceSummary(input: ProductSummaryInput): string | null {
  const valid = input.offers.filter(offer => Number.isFinite(offer.price) && offer.price > 0);
  const stores = new Set(valid.map(offer => offer.store)).size;
  const cheapest = stores >= 2 ? [...valid].sort((a, b) => a.price - b.price)[0] : undefined;
  const price = cheapest?.price ?? (input.price && input.price > 0 ? input.price : null);
  if (!price) return null;
  const parts = [cheapest
    ? `Comparamos este produto em ${stores} lojas parceiras e o menor preço hoje é ${money(price)}, na ${cheapest.store}.`
    : `Hoje este produto custa ${money(price)} na ${input.store}, a única loja parceira em que o encontramos.`];
  const lowest = input.priceHistory.filter(point => Number.isFinite(point.price) && point.price > 0 && Number.isFinite(Date.parse(point.date))).sort((a, b) => a.price - b.price || Date.parse(a.date) - Date.parse(b.date))[0];
  if (lowest) parts.push(lowest.price < price
    ? `O menor preço que já registramos foi ${money(lowest.price)}, em ${day(lowest.date)}.`
    : `Este é o menor preço que já registramos, visto pela primeira vez em ${day(lowest.date)}.`);
  if (input.lastSyncedAt && Number.isFinite(Date.parse(input.lastSyncedAt))) parts.push(`Preço verificado pela última vez em ${day(input.lastSyncedAt)}.`);
  return parts.join(' ');
}
