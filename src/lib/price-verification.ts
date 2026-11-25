export type VerificationAge = { amount: number; unit: 'minute' | 'hour' | 'day' };

/** Presentation only: never changes price/stock freshness rules. */
export function verificationAge(value: string | null | undefined, now: number): VerificationAge | null {
  if (!value) return null;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || timestamp > now) return null;
  const minutes = Math.floor((now - timestamp) / 60_000);
  if (minutes < 60) return { amount: minutes, unit: 'minute' };
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? { amount: hours, unit: 'hour' } : { amount: Math.floor(hours / 24), unit: 'day' };
}

export function verificationLabel(age: VerificationAge): string {
  if (age.amount === 0) return 'Verificado agora';
  const units = { minute: ['minuto', 'minutos'], hour: ['hora', 'horas'], day: ['dia', 'dias'] } as const;
  return `Verificado há ${age.amount} ${units[age.unit][age.amount === 1 ? 0 : 1]}`;
}