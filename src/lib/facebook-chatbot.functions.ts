import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { z } from 'zod';
import { CHATBOT_APP_ID, CHATBOT_GRAPH_VERSION, CHATBOT_REDIRECT_URI, CHATBOT_SCOPES, chatbotConfigSchema, leadStatusSchema, type ChatbotConfig } from './facebook-chatbot';

async function admin(db: SupabaseClient<Database>, userId: string) {
  setResponseHeader('Cache-Control', 'private, no-store');
  const result = await db.from('user_roles').select('role').eq('user_id', userId).eq('role', 'admin').maybeSingle();
  if (result.error || !result.data) throw new Error('Acesso restrito ao administrador.');
}
const pageId = z.string().regex(/^\d{1,40}$/);
export const getChatbotAccounts = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await admin(context.supabase, context.userId);
  const [pages, configs] = await Promise.all([
    context.supabase.from('facebook_connected_pages').select('id,page_id,page_name,page_picture_url,ativo,responses_enabled,subscribed_at,connected_at,last_error').order('page_name'),
    context.supabase.from('chatbot_page_config').select('*'),
  ]);
  if (pages.error || configs.error) throw new Error(pages.error?.message ?? configs.error?.message);
  return { pages: pages.data ?? [], configs: configs.data ?? [], configured: Boolean(process.env['FACEBOOK_APP_SECRET'] && process.env['FACEBOOK_TOKEN_ENCRYPTION_KEY']) };
});
export const startChatbotOAuth = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await admin(context.supabase, context.userId);
  if (!process.env['FACEBOOK_APP_SECRET'] || !process.env['FACEBOOK_TOKEN_ENCRYPTION_KEY']) throw new Error('Configure FACEBOOK_APP_SECRET antes de conectar.');
  const { randomNonce, digest } = await import('./facebook-chatbot-crypto.server');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const state = randomNonce(), nonce = randomNonce();
  const saved = await supabaseAdmin.from('facebook_chatbot_oauth_states').insert({ state_hash: await digest(state), browser_hash: await digest(nonce), user_id: context.userId, expires_at: new Date(Date.now() + 10 * 60000).toISOString() });
  if (saved.error) throw new Error(saved.error.message);
  // A same-browser cookie binds the callback to this authenticated initiation; tokens never reach the browser.
  setResponseHeader('Set-Cookie', `cec_fb_oauth=${nonce}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  const url = new URL(`https://www.facebook.com/${CHATBOT_GRAPH_VERSION}/dialog/oauth`);
  url.search = new URLSearchParams({ client_id: CHATBOT_APP_ID, redirect_uri: CHATBOT_REDIRECT_URI, scope: CHATBOT_SCOPES.join(','), state, response_type: 'code' }).toString();
  return { url: url.toString() };
});
export const setChatbotPageActive = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { page_id: string; ativo: boolean }) => z.object({ page_id: pageId, ativo: z.boolean() }).parse(input))
  .handler(async ({ context, data }) => {
    await admin(context.supabase, context.userId);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.from('facebook_connected_pages').select('*').eq('page_id', data.page_id).single();
    if (result.error) throw new Error(result.error.message);
    let subscribedAt = result.data.subscribed_at;
    if (data.ativo && !subscribedAt) {
      const key = process.env['FACEBOOK_TOKEN_ENCRYPTION_KEY'];
      if (!key) throw new Error('Configuração de segurança pendente.');
      const { decryptPageToken } = await import('./facebook-chatbot-crypto.server');
      const { metaRequest, safeMetaError } = await import('./facebook-chatbot.server');
      const token = await decryptPageToken(result.data.page_access_token, data.page_id, key);
      try {
        const response = await metaRequest(`${data.page_id}/subscribed_apps`, token, { subscribed_fields: ['feed', 'messages'] });
        if (response['success'] !== true) throw new Error('A Meta não confirmou a inscrição dos eventos.');
        subscribedAt = new Date().toISOString();
      } catch (error) {
        const message = safeMetaError(error, [token]);
        await supabaseAdmin.from('facebook_connected_pages').update({ last_error: message }).eq('page_id', data.page_id);
        throw new Error(message);
      }
    }
    const saved = await supabaseAdmin.from('facebook_connected_pages').update({ ativo: data.ativo, subscribed_at: subscribedAt, ...(data.ativo ? {} : { responses_enabled: false }), last_error: null }).eq('page_id', data.page_id);
    if (saved.error) throw new Error(saved.error.message);
    return { ok: true };
  });
export const saveChatbotConfig = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: ChatbotConfig) => chatbotConfigSchema.parse(input)).handler(async ({ context, data }) => {
    await admin(context.supabase, context.userId);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.from('chatbot_page_config').upsert({ ...data, updated_at: new Date().toISOString() });
    if (result.error) throw new Error(result.error.message);
    return { ok: true };
  });
export const setChatbotResponses = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { page_id: string; enabled: boolean }) => z.object({ page_id: pageId, enabled: z.boolean() }).parse(input))
  .handler(async ({ context, data }) => {
    await admin(context.supabase, context.userId);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.from('facebook_connected_pages').update({ responses_enabled: data.enabled }).eq('page_id', data.page_id).eq('ativo', true).select('page_id').maybeSingle();
    if (result.error) throw new Error(result.error.message);
    if (!result.data) throw new Error('Ative a página antes de autorizar respostas.');
    return { ok: true };
  });
export const getChatbotLeads = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { page_id: string; status: string; page: number }) => z.object({ page_id: z.union([z.literal(''), pageId]), status: z.union([z.literal(''), leadStatusSchema]), page: z.number().int().min(0).max(10000) }).parse(input))
  .handler(async ({ context, data }) => {
    await admin(context.supabase, context.userId);
    let query = context.supabase.from('chatbot_leads').select('*', { count: 'exact' }).order('created_at', { ascending: false });
    if (data.page_id) query = query.eq('page_id', data.page_id);
    if (data.status) query = query.eq('status', data.status);
    const result = await query.range(data.page * 30, data.page * 30 + 29);
    if (result.error) throw new Error(result.error.message);
    let messages = context.supabase.from('chatbot_received_messages').select('*').order('received_at', { ascending: false }).limit(100);
    if (data.page_id) messages = messages.eq('page_id', data.page_id);
    const received = await messages;
    if (received.error) throw new Error(received.error.message);
    return { leads: result.data ?? [], total: result.count ?? 0, messages: received.data ?? [] };
  });
