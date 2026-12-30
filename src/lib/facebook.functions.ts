import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { z } from 'zod';
import { facebookPostSchema, type FacebookPostInput } from './facebook-posts';

async function checkAdmin(db: SupabaseClient<Database>, userId: string) {
  setResponseHeader('Cache-Control', 'private, no-store');
  const role = await db.from('user_roles').select('role').eq('user_id', userId).eq('role', 'admin').maybeSingle();
  if (role.error || !role.data) throw new Error('Acesso restrito ao administrador.');
}

export const getFacebookPosts = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { page: number; historyPage: number }) => z.object({ page: z.number().int().min(0).max(10000), historyPage: z.number().int().min(0).max(10000) }).parse(input))
  .handler(async ({ context, data }) => {
    await checkAdmin(context.supabase, context.userId);
    const [queue, history] = await Promise.all([
      context.supabase.from('facebook_posts').select('*', { count: 'exact' }).in('status', ['agendado', 'publicando']).order('scheduled_at').range(data.page * 30, data.page * 30 + 29),
      context.supabase.from('facebook_posts').select('*', { count: 'exact' }).in('status', ['publicado', 'falhou', 'cancelado']).order('updated_at', { ascending: false }).range(data.historyPage * 30, data.historyPage * 30 + 29),
    ]);
    if (queue.error || history.error) throw new Error(queue.error?.message ?? history.error?.message);
    return { queue: queue.data ?? [], history: history.data ?? [], total: queue.count ?? 0, historyTotal: history.count ?? 0,
      configured: Boolean(process.env['FACEBOOK_PAGE_ID'] && process.env['FACEBOOK_PAGE_ACCESS_TOKEN']) };
  });

export const saveFacebookPost = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: FacebookPostInput) => facebookPostSchema.parse(input))
  .handler(async ({ context, data }) => {
    await checkAdmin(context.supabase, context.userId);
    if (data.publish_now && !(process.env['FACEBOOK_PAGE_ID'] && process.env['FACEBOOK_PAGE_ACCESS_TOKEN'])) throw new Error('Configure as credenciais do Facebook antes de publicar agora. Você pode agendar enquanto isso.');
    const now = new Date().toISOString();
    const fields = { text: data.text, image_url: data.image_url || null, link_url: data.link_url || null, scheduled_at: data.publish_now ? now : data.scheduled_at ?? now, updated_at: now };
    // The privileged immediate-send path is available only after the authenticated admin check above.
    // Ordinary admin writes retain the database's future-schedule validation.
    const writer = data.publish_now
      ? (await import('@/integrations/supabase/client.server')).supabaseAdmin
      : context.supabase;
    const result = data.id
      ? await writer.from('facebook_posts').update(fields).eq('id', data.id).eq('status', 'agendado').gt('scheduled_at', now).select('id').maybeSingle()
      : await writer.from('facebook_posts').insert(fields).select('id').single();
    if (result.error) throw new Error(result.error.message);
    if (!result.data) throw new Error('Este post já chegou ao horário de envio ou mudou de status. Atualize a fila.');
    if (data.publish_now) {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const { sendFacebookPost } = await import('./facebook.server');
      return { id: result.data.id, ...(await sendFacebookPost(supabaseAdmin, result.data.id)) };
    }
    return { id: result.data.id, status: 'agendado' };
  });

export const cancelFacebookPost = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    await checkAdmin(context.supabase, context.userId);
    const result = await context.supabase.from('facebook_posts').update({ status: 'cancelado', updated_at: new Date().toISOString() }).eq('id', data.id).eq('status', 'agendado').select('id').maybeSingle();
    if (result.error) throw new Error(result.error.message);
    if (!result.data) throw new Error('O envio já começou ou o post mudou de status.');
    return { ok: true };
  });