import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { dailyDrop, evaluateBrakes, type DepartmentState, type Health } from './ml-pilot-expansion';

type Ctx = { supabase: any; userId: string };
async function assertAdmin(context: Ctx) {
  const role = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
  if (role.error || !role.data) throw new Error('Acesso restrito ao administrador.');
}
async function adminDb() {
  return (await import('@/integrations/supabase/client.server')).supabaseAdmin;
}
async function logEvent(department: string | null, kind: string, note: string) {
  await (await adminDb()).from('ml_pilot_events').insert({ department, kind, note });
}

export type ExpansionDepartmentRow = { department: string; position: number; enabled: boolean; state: DepartmentState; note: string | null; gateSample: number | null; gateMatched: number | null;
  gateGreen: number | null; eligible: number; included: number; withBlock: number; newToday: number; gatePending: number };
export type ExpansionExample = { objectId: string; title: string; ourPrice: number | null; offers: Array<{ seller: string; price: number }> };

export const getExpansionStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  setResponseHeader('Cache-Control', 'no-store');
  await assertAdmin(context as Ctx);
  const db = (context as Ctx).supabase;
  const [settings, departments, stats, health, snaps, events] = await Promise.all([
    db.from('ml_pilot_settings').select('expansion_paused,expansion_pause_reason,expansion_paused_at,daily_limit,daily_limit_effective,cycle_overrun_at').eq('singleton', true).single(),
    db.from('ml_pilot_departments').select('*').order('position'),
    db.rpc('ml_pilot_department_stats'),
    db.rpc('ml_pilot_health'),
    db.from('ml_pilot_daily').select('day,with_block').order('day', { ascending: false }).limit(2),
    db.from('ml_pilot_events').select('at,department,kind,note').order('at', { ascending: false }).limit(15),
  ]);
  if (settings.error || departments.error || stats.error || health.error) throw new Error('Não foi possível consultar a expansão.');
  const h = health.data as Health;
  const byDept = new Map<string, any>((stats.data ?? []).map((row: any) => [row.department, row]));
  const rows: ExpansionDepartmentRow[] = (departments.data ?? []).map((d: any): ExpansionDepartmentRow => {
    const s = byDept.get(d.department);
    return { department: d.department, position: d.position, enabled: d.enabled, state: d.state as DepartmentState, note: d.state_note as string | null,
      gateSample: d.gate_sample as number | null, gateMatched: d.gate_matched as number | null, gateGreen: d.gate_green as number | null,
      eligible: s?.eligible ?? 0, included: s?.included ?? 0, withBlock: s?.with_block ?? 0, newToday: s?.new_today ?? 0, gatePending: s?.gate_pending ?? 0 };
  });
  const enabled = rows.filter(r => r.enabled).map(r => r.department);
  const days = snaps.data ?? [];
  const drop = days.length === 2 ? dailyDrop(days[1].with_block, days[0].with_block, enabled) : null;

  // First-day report: 10 examples per department waiting for approval.
  const reports: Record<string, ExpansionExample[]> = {};
  for (const d of rows.filter(r => r.state === 'trial')) {
    const { data: products } = await db.from('ml_pilot_products').select('object_id,title,our_price,green_offers').eq('department', d.department).eq('stage', 'included')
      .order('green_offers', { ascending: false, nullsFirst: false }).order('included_at').limit(10);
    const ids = (products ?? []).map((p: any) => p.object_id);
    const { data: offers } = ids.length ? await db.from('ml_pilot_offers').select('object_id,seller_nickname,official_store,mercado_lider,price').in('object_id', ids).order('price') : { data: [] };
    reports[d.department] = (products ?? []).map((p: any) => ({ objectId: p.object_id, title: p.title, ourPrice: p.our_price === null ? null : Number(p.our_price),
      offers: (offers ?? []).filter((o: any) => o.object_id === p.object_id).map((o: any) => ({ seller: o.official_store || o.mercado_lider ? o.seller_nickname : 'Vendedor do Mercado Livre', price: Number(o.price) })) }));
  }
  return {
    paused: settings.data.expansion_paused as boolean, pauseReason: settings.data.expansion_pause_reason as string | null, pausedAt: settings.data.expansion_paused_at as string | null,
    dailyLimit: settings.data.daily_limit as number, dailyLimitEffective: settings.data.daily_limit_effective as number,
    departments: rows, brakes: evaluateBrakes(h, drop), reports,
    events: (events.data ?? []) as Array<{ at: string; department: string | null; kind: string; note: string }>,
  };
});

export const setExpansionPaused = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { paused: boolean }) => z.object({ paused: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'no-store');
    await assertAdmin(context as Ctx);
    const { error } = await (context as Ctx).supabase.from('ml_pilot_settings').update(data.paused
      ? { expansion_paused: true, expansion_pause_reason: 'Pausada manualmente no admin.', expansion_paused_at: new Date().toISOString(), updated_by: (context as Ctx).userId }
      : { expansion_paused: false, expansion_pause_reason: null, expansion_paused_at: null, updated_by: (context as Ctx).userId }).eq('singleton', true);
    if (error) throw new Error('Não foi possível alterar a expansão.');
    await logEvent(null, data.paused ? 'paused' : 'resumed', data.paused ? 'Expansão pausada manualmente.' : 'Expansão retomada manualmente.');
    return data;
  });

export const setExpansionDailyLimit = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { limit: number }) => z.object({ limit: z.number().int().min(0).max(5000) }).parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'no-store');
    await assertAdmin(context as Ctx);
    const { error } = await (context as Ctx).supabase.from('ml_pilot_settings').update({ daily_limit: data.limit, daily_limit_effective: data.limit, updated_by: (context as Ctx).userId }).eq('singleton', true);
    if (error) throw new Error('Não foi possível salvar o limite diário.');
    await logEvent(null, 'limit', `Limite diário definido para ${data.limit} produtos.`);
    return data;
  });

const departmentInput = z.object({ department: z.string().min(1).max(60) });

export const setExpansionDepartment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { department: string; enabled: boolean }) => departmentInput.extend({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'no-store');
    await assertAdmin(context as Ctx);
    const ctx = context as Ctx, now = new Date().toISOString();
    const { data: current, error } = await ctx.supabase.from('ml_pilot_departments').select('state').eq('department', data.department).maybeSingle();
    if (error || !current) throw new Error('Departamento não encontrado.');
    // Switching a department back on after a failed gate measures it again.
    const retry = data.enabled && current.state === 'gate_failed';
    const { error: updateError } = await ctx.supabase.from('ml_pilot_departments').update({ enabled: data.enabled, updated_at: now, updated_by: ctx.userId,
      ...(retry ? { state: 'queued', state_note: 'Nova medição solicitada no admin.', gate_sample: null, gate_matched: null, gate_green: null, gate_started_at: null, gate_measured_at: null } : {}) }).eq('department', data.department);
    if (updateError) throw new Error('Não foi possível alterar o departamento.');
    const db = await adminDb();
    if (retry) await db.from('ml_pilot_products').update({ gate_sample: false, stage: 'prospect', updated_at: now }).eq('department', data.department).neq('stage', 'included');
    // A switched-on department needs its products in the list: read it again on the next slice.
    if (data.enabled) await db.from('ml_pilot_settings').update({ roster_refreshed_at: null }).eq('singleton', true).is('roster_cursor', null);
    await logEvent(data.department, data.enabled ? 'department_on' : 'department_off', data.enabled ? `Departamento ligado no admin${retry ? ' (nova medição)' : ''}.` : 'Departamento desligado no admin: o bloco some das páginas dele e a atualização para.');
    return data;
  });

export const approveExpansionDepartment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { department: string }) => departmentInput.parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'no-store');
    await assertAdmin(context as Ctx);
    const ctx = context as Ctx, now = new Date().toISOString();
    const { data: updated, error } = await ctx.supabase.from('ml_pilot_departments').update({ state: 'approved', approved_at: now, approved_by: ctx.userId, state_note: 'Aprovado no admin; expansão completa liberada.', updated_at: now, updated_by: ctx.userId })
      .eq('department', data.department).eq('state', 'trial').select('department');
    if (error || !updated?.length) throw new Error('Este departamento não está aguardando aprovação.');
    await logEvent(data.department, 'approved', 'Aprovado no admin: a expansão completa do departamento continua no ritmo diário.');
    return data;
  });
