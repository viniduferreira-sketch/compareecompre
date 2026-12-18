/**
 * Mercado Livre answers 403 (PolicyAgent) on the listing endpoints when the application is not allowed to read
 * sellers' offers. Retrying does not help, so callers stop at the first such answer and wait before one new attempt.
 */
export const ML_BLOCK_WAIT_HOURS = 6;
export const ML_BLOCKED_MESSAGE = 'O Mercado Livre recusou a consulta de anúncios e preços (HTTP 403, bloqueio por política da aplicação).';

export function isListingBlock(status: number): boolean {
  return status === 403;
}

/** When the next attempt may run after a block, as an ISO date. */
export function blockedUntil(now: number, hours = ML_BLOCK_WAIT_HOURS): string {
  return new Date(now + hours * 3_600_000).toISOString();
}

export function blockedNote(hours = ML_BLOCK_WAIT_HOURS): string {
  return `403: Mercado Livre recusou a consulta de anúncios; nova tentativa em ${hours} h`;
}
