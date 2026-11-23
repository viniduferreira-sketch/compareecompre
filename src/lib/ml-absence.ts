/** Share of active Mercado Livre records a single round may mark unavailable by absence; above it nothing is written. */
export const ML_ABSENCE_MAX_SHARE = 0.3;

export type AbsenceRecord = { objectID: string; source?: string | null; status?: string | null };

/** Active ML records missing from this round's verified set, or null when the brake blocks the round. */
export function planAbsentUnavailable(existing: AbsenceRecord[], seenIds: Set<string>, maxShare = ML_ABSENCE_MAX_SHARE): { ids: string[]; active: number; blocked: boolean } {
  const active = existing.filter((r) => r.source === "mercadolivre" && r.status !== "unavailable");
  const ids = active.filter((r) => !seenIds.has(r.objectID)).map((r) => r.objectID);
  const blocked = active.length > 0 && ids.length / active.length > maxShare;
  return { ids: blocked ? [] : ids, active: active.length, blocked };
}
