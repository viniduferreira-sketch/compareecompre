import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { CAPTION_LIMIT, CAPTION_RAW_LIMIT, TELEGRAM_STATUSES, visibleLength } from './telegram-posts';

type Ctx = { supabase: { from: (t: 'user_roles') => any }; userId: string };
/** Role check through the caller's own session; only then is the service client loaded. */
async function adminDb(context: unknown) {
  const ctx = context as Ctx;
  const role = await ctx.supabase.from('user_roles').select('role').eq('user_id', ctx.userId).eq('role', 'admin').maybeSingle();
  if (role.error || !role.data) throw new Error('Acesso restrito ao administrador.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return { db: supabaseAdmin, userId: ctx.userId };
}
const idInput = z.object({ id: z.string().uuid() });

export const getTelegramQueue = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { status: string; offset: number }) => z.object({ status: z.enum(TELEGRAM_STATUSES), offset: z.number().int().min(0).max(10_000) }).parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { db } = await adminDb(context);
    const order = data.status === 'enviado' ? 'sent_at' : data.status === 'aprovado' ? 'approved_at' : 'created_at';
    const [settings, posts, counts, log] = await Promise.all([
      db.from('telegram_settings').select('*').eq('singleton', true).single(),
      db.from('telegram_posts').select('*', { count: 'exact' }).eq('status', data.status).order(order, { ascending: false, nullsFirst: false }).range(data.offset, data.offset + 29),
      Promise.all(TELEGRAM_STATUSES.map(async s => [s, (await db.from('telegram_posts').select('id', { count: 'exact', head: true }).eq('status', s)).count ?? 0] as const)),
      db.from('telegram_log').select('id,created_at,level,post_id,message').order('created_at', { ascending: false }).limit(40),
    ]);
    if (settings.error || posts.error) throw new Error('Não foi possível ler a fila do Telegram.');
    const ids = (posts.data ?? []).filter(p => p.sent_at).map(p => p.id);
    const visits = new Map<string, number>(), clicks = new Map<string, number>(), linkClicks = new Map<string, number>();
    if (ids.length) {
      const [v, c, l] = await Promise.all([
        db.from('telegram_post_visits').select('post_id').in('post_id', ids).limit(20_000),
        db.from('outbound_clicks').select('utm_content').eq('utm_source', 'telegram').in('utm_content', ids).limit(20_000),
        db.from('telegram_link_clicks').select('post_id').in('post_id', ids).limit(20_000),
      ]);
      for (const row of v.data ?? []) visits.set(row.post_id, (visits.get(row.post_id) ?? 0) + 1);
      for (const row of l.data ?? []) linkClicks.set(row.post_id, (linkClicks.get(row.post_id) ?? 0) + 1);
      for (const row of c.data ?? []) if (row.utm_content) clicks.set(row.utm_content, (clicks.get(row.utm_content) ?? 0) + 1);
    }
    const { send_lock_until: _lock, ...publicSettings } = settings.data;
    return {
      tokenConfigured: !!process.env['TELEGRAM_BOT_TOKEN'],
      settings: publicSettings,
      counts: Object.fromEntries(counts) as Record<typeof TELEGRAM_STATUSES[number], number>,
      total: posts.count ?? 0,
      posts: (posts.data ?? []).map(p => ({ ...p, price: p.price === null ? null : Number(p.price), previous_price: p.previous_price === null ? null : Number(p.previous_price), percent: p.percent === null ? null : Number(p.percent),
        sent_price: p.sent_price === null ? null : Number(p.sent_price), visits: visits.get(p.id) ?? 0, clicks: clicks.get(p.id) ?? 0, linkClicks: linkClicks.get(p.id) ?? 0 })),
      log: log.data ?? [],
    };
  });

const settingsInput = z.object({
  min_drop_percent: z.number().min(5).max(70), ml_min_cheaper_percent: z.number().min(1).max(70), store_discount_min_percent: z.number().min(5).max(90),
  max_per_day: z.number().int().min(0).max(100), min_interval_minutes: z.number().int().min(0).max(1440),
  window_start_hour: z.number().int().min(0).max(23), window_end_hour: z.number().int().min(1).max(24),
  max_per_store: z.number().int().min(0).max(100), max_per_department: z.number().int().min(0).max(100),
  repeat_days: z.number().int().min(0).max(90), repeat_min_drop_percent: z.number().min(0).max(90),
  cancel_on_price_change: z.boolean(), blocked_stores: z.array(z.string().trim().min(1).max(100)).max(200),
}).refine(s => s.window_end_hour > s.window_start_hour, { message: 'O fim do horário precisa ser depois do início.' });

export const saveTelegramSettings = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: z.input<typeof settingsInput>) => settingsInput.parse(input)).handler(async ({ data, context }) => {
  const { db, userId } = await adminDb(context);
  const { error } = await db.from('telegram_settings').update({ ...data, updated_at: new Date().toISOString(), updated_by: userId }).eq('singleton', true);
  if (error) throw new Error('Não foi possível salvar as regras.');
  return { ok: true };
});

export const setTelegramSwitch = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: { key: 'paused' | 'auto_send'; value: boolean }) => z.object({ key: z.enum(['paused', 'auto_send']), value: z.boolean() }).parse(input)).handler(async ({ data, context }) => {
  const { db, userId } = await adminDb(context);
  const { error } = await db.from('telegram_settings').update({ ...(data.key === 'paused' ? { paused: data.value } : { auto_send: data.value }), updated_at: new Date().toISOString(), updated_by: userId }).eq('singleton', true);
  if (error) throw new Error('Não foi possível alterar.');
  const { telegramLog } = await import('./telegram.server');
  await telegramLog(db, 'info', data.key === 'paused' ? (data.value ? 'Todos os envios foram pausados.' : 'Envios retomados.') : (data.value ? 'Envio automático ligado.' : 'Envio automático desligado.'));
  return { ok: true };
});

export const approveAndSendNow = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: { id: string }) => idInput.parse(input)).handler(async ({ data, context }) => {
  const { db, userId } = await adminDb(context);
  const now = new Date().toISOString();
  const { data: rows, error } = await db.from('telegram_posts').update({ status: 'aprovado', approved_at: now, approved_by: userId, scheduled_for: null, status_reason: null, updated_at: now })
    .eq('id', data.id).in('status', ['rascunho', 'aprovado']).select('id');
  if (error || !rows?.length) throw new Error('Este post não pode mais ser aprovado.');
  const { sendPost } = await import('./telegram.server');
  const outcome = await sendPost(db, data.id);
  if (outcome.status === 'aguardando') await db.from('telegram_posts').update({ status_reason: `Aguardando: ${outcome.reason}` }).eq('id', data.id);
  return outcome;
});

export const approveAndSchedule = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: { id: string; at: string }) => z.object({ id: z.string().uuid(), at: z.string().datetime({ offset: true }) }).parse(input)).handler(async ({ data, context }) => {
  const { db, userId } = await adminDb(context);
  if (Date.parse(data.at) < Date.now() - 60_000) throw new Error('Escolha um horário no futuro.');
  const now = new Date().toISOString();
  const { data: rows, error } = await db.from('telegram_posts').update({ status: 'aprovado', approved_at: now, approved_by: userId, scheduled_for: data.at, status_reason: null, updated_at: now })
    .eq('id', data.id).in('status', ['rascunho', 'aprovado']).select('id');
  if (error || !rows?.length) throw new Error('Este post não pode mais ser agendado.');
  return { ok: true };
});

export const editTelegramCaption = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: { id: string; caption: string }) => z.object({ id: z.string().uuid(), caption: z.string().trim().min(1).max(CAPTION_RAW_LIMIT).refine(t => visibleLength(t) <= CAPTION_LIMIT, { message: `O texto visível passa de ${CAPTION_LIMIT} caracteres.` }) }).parse(input)).handler(async ({ data, context }) => {
  const { db } = await adminDb(context);
  const { data: rows, error } = await db.from('telegram_posts').update({ caption: data.caption, caption_edited: true, updated_at: new Date().toISOString() }).eq('id', data.id).in('status', ['rascunho', 'aprovado']).select('id');
  if (error || !rows?.length) throw new Error('Só dá para editar rascunhos e posts aprovados ainda não enviados.');
  return { ok: true };
});

export const setTelegramPostStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: { id: string; status: 'rejeitado' | 'cancelado' }) => z.object({ id: z.string().uuid(), status: z.enum(['rejeitado', 'cancelado']) }).parse(input)).handler(async ({ data, context }) => {
  const { db } = await adminDb(context);
  const from = data.status === 'rejeitado' ? ['rascunho'] : ['aprovado'];
  const { data: rows, error } = await db.from('telegram_posts').update({ status: data.status, status_reason: data.status === 'rejeitado' ? 'Rejeitado no admin.' : 'Cancelado no admin.', updated_at: new Date().toISOString() }).eq('id', data.id).in('status', from).select('id');
  if (error || !rows?.length) throw new Error('O status deste post mudou; atualize a página.');
  return { ok: true };
});

export const deleteTelegramMessage = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: { id: string }) => idInput.parse(input)).handler(async ({ data, context }) => {
  const { db } = await adminDb(context);
  const { data: post } = await db.from('telegram_posts').select('id,message_id,deleted_at').eq('id', data.id).maybeSingle();
  if (!post?.message_id || post.deleted_at) throw new Error('Este post não está publicado no canal.');
  const { telegramApi, telegramLog } = await import('./telegram.server');
  const { TELEGRAM_CHANNEL } = await import('./telegram-posts');
  const result = await telegramApi(db, 'deleteMessage', { chat_id: TELEGRAM_CHANNEL, message_id: post.message_id });
  if (!result.ok) { await telegramLog(db, 'error', `Não foi possível apagar a mensagem ${post.message_id}: ${result.description}`, post.id); throw new Error(`O Telegram não apagou: ${result.description}`); }
  await db.from('telegram_posts').update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', post.id);
  await telegramLog(db, 'info', `Mensagem ${post.message_id} apagada do canal.`, post.id);
  return { ok: true };
});

export const sendTelegramTest = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { db } = await adminDb(context);
  const { telegramApi, telegramLog } = await import('./telegram.server');
  const { TELEGRAM_CHANNEL } = await import('./telegram-posts');
  const result = await telegramApi<{ message_id: number }>(db, 'sendMessage', { chat_id: TELEGRAM_CHANNEL, text: 'Mensagem de teste do Compare e Compre: a conexão com o canal está funcionando.' });
  if (!result.ok) { await telegramLog(db, 'error', `Mensagem de teste falhou: ${result.description}`); throw new Error(`O Telegram recusou: ${result.description}`); }
  await telegramLog(db, 'info', `Mensagem de teste enviada (mensagem ${result.result.message_id}).`);
  return { messageId: result.result.message_id };
});

export const generateTelegramDrafts = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: { replaceOpenDrafts?: boolean } | undefined) => z.object({ replaceOpenDrafts: z.boolean().optional() }).parse(input ?? {})).handler(async ({ data, context }) => {
  const { db } = await adminDb(context);
  const { generateDrafts } = await import('./telegram.server');
  return generateDrafts(db, { replaceOpenDrafts: data.replaceOpenDrafts ?? false });
});

export const refreshTelegramSubscribers = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { db } = await adminDb(context);
  const { refreshSubscribers } = await import('./telegram.server');
  const n = await refreshSubscribers(db);
  if (n === null) throw new Error('Não foi possível ler os inscritos do canal (veja o registro).');
  return { subscribers: n };
});
