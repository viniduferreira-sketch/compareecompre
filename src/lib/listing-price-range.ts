/** Accept Brazilian currency input and dot decimals without changing cents. */
export function parseListingPrice(raw: string): number | undefined {
  const clean = raw.trim().replace(/^R\$\s*/, '').replace(/\s/g, '');
  if (!clean) return undefined;
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.')
    : /^\d{1,3}(?:\.\d{3})+$/.test(clean) ? clean.replace(/\./g, '') : clean;
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return undefined;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) / 100 : undefined;
}

export function recentDropFilter(ids: readonly string[]): string {
  const unique = [...new Set(ids)];
  return unique.length ? `(${unique.map(id => `objectID:${JSON.stringify(id)}`).join(' OR ')})`
    : 'objectID:"__no_recent_price_drop__"';
}