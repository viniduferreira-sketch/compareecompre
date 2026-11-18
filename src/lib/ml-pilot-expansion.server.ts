/**
 * Daily planner of the "Compare as ofertas" expansion, run at the start of every pilot slice (DB-only, no API calls).
 * It rolls the São Paulo day (daily snapshot, pace adjustment, day-over-day brake), checks the live brakes, then walks
 * departments in rollout order: queue the 200-product gate, decide it, include the 100-product first day, wait for
 * the admin approval and, once approved, include up to the daily limit. Measurement itself runs in the normal refresh
 * workers (included products first), so pausing the expansion never stops refreshing switched-on offers.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { EXPANSION_CONFIG, cycleOverran, dailyDrop, evaluateBrakes, evaluateGate, nextDailyLimit, saoPauloDay, type Health } from './ml-pilot-expansion';

type Db = SupabaseClient<Database>;
type Stats = Database['public']['Functions']['ml_pilot_department_stats']['Returns'][number];
const HOUR = 3_600_000;

export async function recordExpansionEvent(db: Db, department: string | null, kind: string, note: string) {
  await db.from('ml_pilot_events').insert({ department, kind, note: note.slice(0, 1000) });
}

export async function planExpansion(db: Db) {
  const [settingsRes, departmentsRes, healthRes] = await Promise.all([
    db.from('ml_pilot_settings').select('*').eq('singleton', true).single(),
    db.from('ml_pilot_departments').select('*').order('position'),
    db.rpc('ml_pilot_health'),
  ]);
  if (settingsRes.error || !settingsRes.data || departmentsRes.error || healthRes.error) throw new Error('expansão: leitura do estado falhou');
  const settings = settingsRes.data;
  const departments = departmentsRes.data ?? [];
  const health = healthRes.data as unknown as Health;
  const enabled = departments.filter(d => d.enabled).map(d => d.department);
  const today = saoPauloDay();
  let effective = settings.daily_limit_effective;
  let paused = settings.expansion_paused;
  const now = new Date().toISOString();

  if (cycleOverran(health)) await db.from('ml_pilot_settings').update({ cycle_overrun_at: now }).eq('singleton', true);

  // Day rollover: snapshot, pace for the new day and the day-over-day brake (evaluated once per day).
  if (settings.expansion_day !== today) {
    const overran = Boolean(settings.cycle_overrun_at && Date.now() - Date.parse(settings.cycle_overrun_at) < 24 * HOUR) || cycleOverran(health);
    if (settings.expansion_day) effective = nextDailyLimit(settings.daily_limit, settings.daily_limit_effective, overran);
    const { data: previous } = await db.from('ml_pilot_daily').select('day,with_block').lt('day', today).order('day', { ascending: false }).limit(1).maybeSingle();
    await db.from('ml_pilot_daily').upsert({ day: today, with_block: health.withBlock, daily_limit: effective }, { onConflict: 'day', ignoreDuplicates: true });
    await db.from('ml_pilot_settings').update({ expansion_day: today, daily_limit_effective: effective }).eq('singleton', true);
    if (effective < settings.daily_limit_effective) await recordExpansionEvent(db, null, 'pace', `Ritmo diário reduzido de ${settings.daily_limit_effective} para ${effective} produtos porque a atualização de 6 horas não terminou a tempo.`);
    const drop = dailyDrop(previous?.with_block as Record<string, number> | undefined, health.withBlock, enabled);
    const dropBrake = evaluateBrakes(health, drop).find(b => b.key === 'daily_drop');
    if (!paused && dropBrake?.tripped) {
      const reason = `${dropBrake.label}: ${dropBrake.value} (limite: ${dropBrake.limit})`;
      await db.from('ml_pilot_settings').update({ expansion_paused: true, expansion_pause_reason: `Freio automático — ${reason}`, expansion_paused_at: now }).eq('singleton', true);
      await recordExpansionEvent(db, null, 'brake', `Expansão pausada automaticamente. ${reason}.`);
      paused = true;
    }
  }
  if (paused) return { paused: true, included: 0 };

  // Live brakes (the day-over-day one is checked only at the day change above).
  const tripped = evaluateBrakes(health, null).filter(b => b.tripped && b.key !== 'daily_drop');
  if (tripped.length) {
    const reason = tripped.map(b => `${b.label}: ${b.value} (limite: ${b.limit})`).join(' · ');
    await db.from('ml_pilot_settings').update({ expansion_paused: true, expansion_pause_reason: `Freio automático — ${reason}`, expansion_paused_at: now }).eq('singleton', true);
    await recordExpansionEvent(db, null, 'brake', `Expansão pausada automaticamente. ${reason}.`);
    return { paused: true, included: 0 };
  }

  const { data: statsRows, error: statsError } = await db.rpc('ml_pilot_department_stats');
  if (statsError) throw new Error('expansão: cobertura indisponível');
  const stats = new Map((statsRows ?? []).map(row => [row.department, row]));
  const empty: Stats = { department: '', eligible: 0, included: 0, with_block: 0, new_today: 0, prospects: 0, measuring: 0, measured_matched: 0, gate_total: 0, gate_pending: 0, gate_matched: 0, gate_green: 0 };
  let quota = Math.max(0, effective - (statsRows ?? []).reduce((n, row) => n + row.new_today, 0));
  let included = 0;
  const rosterReady = Boolean(settings.roster_refreshed_at && !settings.roster_cursor);
  const include = async (department: string, limit: number) => {
    if (limit <= 0) return 0;
    const { data, error } = await db.rpc('ml_pilot_include', { _department: department, _limit: limit });
    if (error) throw new Error(`expansão: inclusão falhou (${department})`);
    const n = data ?? 0; quota -= n; included += n; return n;
  };
  const queue = async (department: string, limit: number, gate: boolean) => {
    if (limit <= 0) return 0;
    const { data, error } = await db.rpc('ml_pilot_queue_measure', { _department: department, _limit: limit, _gate: gate });
    if (error) throw new Error(`expansão: fila de medição falhou (${department})`);
    return data ?? 0;
  };

  for (const dept of departments) {
    if (!dept.enabled || dept.state === 'gate_failed') continue;
    const s = stats.get(dept.department) ?? empty;
    const name = dept.department;
    if (dept.state === 'approved') {
      const available = s.measured_matched - (quota > 0 && s.measured_matched ? await include(name, Math.min(quota, s.measured_matched)) : 0);
      if (quota > 0 && s.prospects) await queue(name, Math.min(s.prospects, Math.ceil(quota * EXPANSION_CONFIG.measureOverhead) - s.measuring), false);
      if (s.prospects + s.measuring > 0 || available > 0) break; // still has products to include: later departments wait
      continue;
    }
    if (dept.state === 'queued') {
      // Wait for a complete product list that already contains this department.
      if (!rosterReady || (!s.eligible && Date.parse(settings.roster_refreshed_at!) < Date.parse(dept.updated_at))) break;
      const n = await queue(name, EXPANSION_CONFIG.gateSample, true);
      if (!n) {
        const note = 'Reprovado na medição: nenhum produto visível com EAN válido.';
        await db.from('ml_pilot_departments').update({ state: 'gate_failed', state_note: note, gate_sample: 0, gate_measured_at: now, updated_at: now }).eq('department', name);
        await recordExpansionEvent(db, name, 'gate_failed', note);
        continue;
      }
      await db.from('ml_pilot_departments').update({ state: 'gate', gate_started_at: now, gate_sample: n, state_note: `Medindo ${n} produtos no catálogo do Mercado Livre.`, updated_at: now }).eq('department', name);
      await recordExpansionEvent(db, name, 'gate_started', `Medição iniciada com ${n} produtos (os mais acessados e populares).`);
      break;
    }
    if (dept.state === 'gate') {
      const timedOut = dept.gate_started_at ? Date.now() - Date.parse(dept.gate_started_at) > EXPANSION_CONFIG.gateMaxHours * HOUR : false;
      if (s.gate_pending > s.gate_total * EXPANSION_CONFIG.gateMaxPendingShare && !timedOut) break;
      const gate = evaluateGate(s.gate_total, s.gate_matched, s.gate_green);
      const result = { gate_sample: s.gate_total, gate_matched: s.gate_matched, gate_green: s.gate_green, gate_measured_at: now, state_note: gate.note, updated_at: now };
      if (!gate.pass) {
        await db.from('ml_pilot_departments').update({ ...result, state: 'gate_failed' }).eq('department', name);
        await recordExpansionEvent(db, name, 'gate_failed', `${gate.note} Seguindo para o próximo departamento.`);
        continue;
      }
      await db.from('ml_pilot_departments').update({ ...result, state: 'trial', trial_started_at: now }).eq('department', name);
      await recordExpansionEvent(db, name, 'gate_passed', `${gate.note} Primeiro dia: até ${EXPANSION_CONFIG.trialSize} produtos, depois aguarda aprovação.`);
      await include(name, Math.min(quota, EXPANSION_CONFIG.trialSize));
      break;
    }
    if (dept.state === 'trial') {
      if (s.included < EXPANSION_CONFIG.trialSize) await include(name, Math.min(quota, EXPANSION_CONFIG.trialSize - s.included));
      break; // waits for the admin approval
    }
  }
  return { paused: false, included };
}
