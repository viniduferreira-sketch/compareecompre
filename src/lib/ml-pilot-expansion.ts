/**
 * Automatic, gradual expansion of the Mercado Livre "Compare as ofertas" block: pure rules shared by the
 * routine (ml-pilot-expansion.server.ts), the admin card and tests. Departments are processed one at a time
 * in rollout order; each one passes a measured gate, a 100-product first day and an admin approval.
 */
export const EXPANSION_ORDER = ['Celulares', 'Eletrônicos', 'Casa', 'Games', 'Beleza', 'Esportes', 'Brinquedos', 'Ferramentas e Construção',
  'Livros e Papelaria', 'Alimentos e Bebidas', 'Automotivo', 'Moda'] as const;

export const EXPANSION_CONFIG = {
  gateSample: 200,
  gateMinMatchedShare: 0.6,
  gateMinGreenShare: 0.5,
  /** The gate is decided when at most this share is still waiting (persistent API errors), or after this many hours. */
  gateMaxPendingShare: 0.02,
  gateMaxHours: 24,
  trialSize: 100,
  defaultDailyLimit: 500,
  minDailyLimit: 50,
  /** Never use more than this share of the 20 calls/second limit. */
  maxCallShare: 0.6,
  /** Products queued for measurement per still-missing inclusion (part of them has no catalog match). */
  measureOverhead: 1.5,
  brakes: {
    rateLimitedShare: 0.02,
    minCallsForRate: 200,
    staleOfferShare: 0.1,
    lateShare: 0.01,
    dailyDropShare: 0.2,
    minBlocksForDrop: 50,
  },
} as const;

export type DepartmentState = 'queued' | 'gate' | 'gate_failed' | 'trial' | 'approved';
export const DEPARTMENT_STATE_LABEL: Record<DepartmentState, string> = {
  queued: 'Na fila', gate: 'Medindo 200 produtos', gate_failed: 'Não passou na medição', trial: 'Aguardando aprovação', approved: 'Aprovado',
};

const pct = (value: number) => `${(value * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

/** Entry gate: at least 60% of the sample found in the ML catalog and 50% with at least one green offer. */
export function evaluateGate(sample: number, matched: number, green: number): { pass: boolean; note: string } {
  if (sample <= 0) return { pass: false, note: 'Nenhum produto com EAN válido para medir.' };
  const m = matched / sample, g = green / sample;
  const parts = [`${matched} de ${sample} no catálogo (${pct(m)}, mínimo 60%)`, `${green} com oferta verde (${pct(g)}, mínimo 50%)`];
  const pass = m >= EXPANSION_CONFIG.gateMinMatchedShare && g >= EXPANSION_CONFIG.gateMinGreenShare;
  return { pass, note: `${pass ? 'Aprovado na medição' : 'Reprovado na medição'}: ${parts.join('; ')}.` };
}

export type Health = { calls6h: number; rateLimited6h: number; offersTotal: number; offersStale: number; refreshTotal: number; late4h: number; late6h: number; withBlock: Record<string, number> };
export type Brake = { key: 'rate_limited' | 'stale_offers' | 'slow_cycle' | 'daily_drop'; label: string; value: string; limit: string; tripped: boolean };

/** Share of products with a block lost since the previous daily snapshot, over departments present and switched on in both. */
export function dailyDrop(previous: Record<string, number> | null | undefined, current: Record<string, number>, enabled: readonly string[]): { before: number; after: number; share: number } | null {
  if (!previous) return null;
  const keys = enabled.filter(d => d in previous && d in current);
  const before = keys.reduce((n, d) => n + (previous[d] ?? 0), 0);
  const after = keys.reduce((n, d) => n + (current[d] ?? 0), 0);
  if (before < EXPANSION_CONFIG.brakes.minBlocksForDrop) return null;
  return { before, after, share: Math.max(0, 1 - after / before) };
}

/** The four automatic brakes. Any tripped brake pauses only the expansion; refreshing switched-on offers continues. */
export function evaluateBrakes(health: Health, drop: { before: number; after: number; share: number } | null): Brake[] {
  const b = EXPANSION_CONFIG.brakes;
  const rate = health.calls6h ? health.rateLimited6h / health.calls6h : 0;
  const stale = health.offersTotal ? health.offersStale / health.offersTotal : 0;
  const late = health.refreshTotal ? health.late4h / health.refreshTotal : 0;
  return [
    { key: 'rate_limited', label: 'Respostas 429 nas últimas 6 h', value: `${health.rateLimited6h} de ${health.calls6h} chamadas (${pct(rate)})`, limit: 'acima de 2%',
      tripped: health.calls6h >= b.minCallsForRate && rate > b.rateLimitedShare },
    { key: 'stale_offers', label: 'Ofertas sem verificação há mais de 24 h', value: `${health.offersStale} de ${health.offersTotal} (${pct(stale)})`, limit: 'acima de 10%',
      tripped: health.offersTotal > 0 && stale > b.staleOfferShare },
    { key: 'slow_cycle', label: 'Atualização atrasada mais de 4 h (ciclo acima de 4 h)', value: `${health.late4h} de ${health.refreshTotal} produtos (${pct(late)})`, limit: 'acima de 1% dos produtos',
      tripped: health.refreshTotal > 0 && late > b.lateShare },
    { key: 'daily_drop', label: 'Queda nos produtos com oferta de um dia para o outro', value: drop ? `${drop.before} → ${drop.after} (−${pct(drop.share)})` : 'sem comparação ainda', limit: 'queda de 20%',
      tripped: Boolean(drop && drop.after <= drop.before * (1 - b.dailyDropShare)) },
  ];
}

/** The 6-hour cycle did not finish when more than 1% of switched-on products waited over 12 hours since their last check. */
export const cycleOverran = (health: Health) => health.refreshTotal > 0 && health.late6h / health.refreshTotal > EXPANSION_CONFIG.brakes.lateShare;

/** Next day's pace: halve after a day whose 6-hour cycle did not finish; otherwise recover a quarter of the configured limit per day. */
export function nextDailyLimit(configured: number, current: number, overran: boolean): number {
  if (overran) return Math.min(configured, Math.max(EXPANSION_CONFIG.minDailyLimit, Math.floor(current / 2)));
  return Math.min(configured, current + Math.ceil(configured / 4));
}

/** Own pacing: 60% of the 20 calls/second limit. */
export const pacedCallsPerSecond = (limit: number) => Math.max(1, Math.floor(limit * EXPANSION_CONFIG.maxCallShare));

/** Start of the current day in São Paulo, as YYYY-MM-DD. */
export function saoPauloDay(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
