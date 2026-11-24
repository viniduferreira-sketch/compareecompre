/** Three balanced, non-overlapping catalog groups; selection never depends on availability. */
export const ML_SYNC_ROUNDS_PER_DAY = 3;
export const ML_SYNC_CRON = '0 3,11,19 * * *';

export function mlSyncRound(now = new Date()): number {
  return Math.floor(now.getUTCHours() / 8);
}

export function mlCatalogRound<T extends { objectID: string; source?: string }>(records: T[], round: number): T[] {
  if (!Number.isInteger(round) || round < 0 || round >= ML_SYNC_ROUNDS_PER_DAY) throw new Error('Rodada inválida.');
  return records.filter(record => record.source === 'mercadolivre')
    .sort((a, b) => a.objectID.localeCompare(b.objectID))
    .filter((_record, index) => index % ML_SYNC_ROUNDS_PER_DAY === round);
}