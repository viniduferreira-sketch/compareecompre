import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { z } from 'zod';
import { CHATBOT_APP_ID, CHATBOT_GRAPH_VERSION, CHATBOT_REDIRECT_URI, chatbotWebhookSchema, consentDecision, matchesKeywords, maySendPrivateReply, privateReplyPayload, type ChatbotWebhook } from './facebook-chatbot';
import { decryptPageToken, digest, encryptPageToken, verifyFacebookSignature } from './facebook-chatbot-crypto.server';

type DB = SupabaseClient<Database>;
type Credentials = { appSecret: string; encryptionKey: string };
const pageSchema = z.object({ id: z.string().regex(/^\d{1,40}$/), name: z.string().max(500), access_token: z.string().min(1), picture: z.object({ data: z.object({ url: z.string() }) }).optional() });
export function safeMetaError(error: unknown, sensitive: string[] = []) {
  let message = error instanceof Error ? error.message : 'Não foi possível concluir a solicitação à Meta.';
  for (const value of sensitive) if (value) message = message.split(value).join('[credencial protegida]');
  return message.replace(/(?:access_token|client_secret|code|appsecret_proof)\s*[=:]\s*[^\s&,]+/gi, '[credencial protegida]').replace(/https?:\/\/\S+/g, '[endereço omitido]').slice(0, 2000);
}
export async function metaRequest(path: string, token: string, body?: Record<string, unknown>) {
  const url = new URL(`https://graph.facebook.com/${CHATBOT_GRAPH_VERSION}/${path}`);
  const response = await fetch(url, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), redirect: 'manual', signal: AbortSignal.timeout(20000) });
  const parsed = await response.json().catch(() => ({})) as { error?: { message?: string; code?: number }; [key: string]: unknown };
  if (!response.ok || parsed.error) throw new Error(safeMetaError(new Error(`Meta HTTP ${response.status}: ${parsed.error?.message ?? response.statusText}`), [token]));
  return parsed;
}

export async function completeFacebookOAuth(db: DB, request: Request, credentials: Credentials) {
  const url = new URL(request.url);
  const state = url.searchParams.get('state'), code = url.searchParams.get('code');
  const nonce = request.headers.get('cookie')?.split(';').map(v => v.trim()).find(v => v.startsWith('cec_fb_oauth='))?.slice('cec_fb_oauth='.length);
  if (!state || !nonce || state.length > 200 || !code || code.length > 4000) throw new Error('Retorno do Facebook inválido ou recusado. Conecte novamente.');
  const now = new Date().toISOString();
  const claimed = await db.from('facebook_chatbot_oauth_states').update({ consumed_at: now }).eq('state_hash', await digest(state)).eq('browser_hash', await digest(nonce)).is('consumed_at', null).gt('expires_at', now).select('user_id').maybeSingle();
  if (claimed.error || !claimed.data) throw new Error('Conexão expirada ou já utilizada. Conecte novamente.');
  const role = await db.from('user_roles').select('role').eq('user_id', claimed.data.user_id).eq('role', 'admin').maybeSingle();
  if (role.error || !role.data) throw new Error('Acesso restrito ao administrador.');
  const response = await fetch(`https://graph.facebook.com/${CHATBOT_GRAPH_VERSION}/oauth/access_token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: CHATBOT_APP_ID, client_secret: credentials.appSecret, redirect_uri: CHATBOT_REDIRECT_URI, code }), redirect: 'manual', signal: AbortSignal.timeout(20000) });
  const tokenBody = await response.json().catch(() => ({})) as { access_token?: string; error?: { message?: string } };
  if (!response.ok || !tokenBody.access_token) throw new Error(safeMetaError(new Error(tokenBody.error?.message ?? `Meta HTTP ${response.status}: falha no login.`), [credentials.appSecret, code]));
  const userToken = tokenBody.access_token;
  let after = '';
  for (let batch = 0; batch < 20; batch++) {
    const result = await metaRequest(`me/accounts?fields=id,name,picture,access_token&limit=100${after ? `&after=${encodeURIComponent(after)}` : ''}`, userToken);
    const pages = z.array(pageSchema).parse(result['data'] ?? []);
    for (const page of pages) {
      const existing = await db.from('facebook_connected_pages').select('id').eq('page_id', page.id).maybeSingle();
      if (existing.error) throw new Error(existing.error.message);
      const fields = { page_id: page.id, page_name: page.name, page_picture_url: page.picture?.data.url ?? null, page_access_token: await encryptPageToken(page.access_token, page.id, credentials.encryptionKey), connected_by: claimed.data.user_id, connected_at: now, last_error: null };
      const saved = existing.data ? await db.from('facebook_connected_pages').update(fields).eq('page_id', page.id) : await db.from('facebook_connected_pages').insert(fields);
      if (saved.error) throw new Error(saved.error.message);
      const config = await db.from('chatbot_page_config').upsert({ page_id: page.id }, { onConflict: 'page_id', ignoreDuplicates: true });
      if (config.error) throw new Error(config.error.message);
    }
    const paging = result['paging'] as { next?: string; cursors?: { after?: string } } | undefined;
    if (!paging?.next) return;
    if (!paging.cursors?.after) throw new Error('A Meta não forneceu a próxima página de contas. Reconecte.');
    after = paging.cursors.after;
  }
  throw new Error('A lista de contas excedeu o limite desta conexão.');
}

async function claimEvent(db: DB, pageId: string, eventId: string) {
  const result = await db.from('facebook_chatbot_events').insert({ page_id: pageId, event_id: eventId });
  if (result.error?.code === '23505') return false;
  if (result.error) throw new Error(result.error.message);
  return true;
}
async function completeEvent(db: DB, eventId: string, error?: string) {
  const result = await db.from('facebook_chatbot_events').update({ status: error ? 'failed' : 'done', error_message: error ?? null }).eq('event_id', eventId);
  if (result.error) throw new Error(result.error.message);
}
export async function processChatbotEvents(db: DB, payload: ChatbotWebhook, credentials: Credentials, graph = metaRequest) {
  if (payload.object !== 'page') return;
  for (const entry of payload.entry) {
    const pageResult = await db.from('facebook_connected_pages').select('*').eq('page_id', entry.id).eq('ativo', true).maybeSingle();
    if (pageResult.error) throw new Error(pageResult.error.message);
    const page = pageResult.data;
    if (!page) continue;
    const configResult = await db.from('chatbot_page_config').select('*').eq('page_id', page.page_id).single();
    if (configResult.error) throw new Error(configResult.error.message);
    const config = configResult.data;
    const token = await decryptPageToken(page.page_access_token, page.page_id, credentials.encryptionKey);
    for (const change of entry.changes ?? []) {
      const comment = change.value;
      if (change.field !== 'feed' || comment.item !== 'comment' || comment.verb !== 'add' || !comment.comment_id || !comment.message || !comment.from?.id || comment.from.id === page.page_id) continue;
      if (!matchesKeywords(comment.message, config.palavras_gatilho) || !page.responses_enabled) continue;
      // The feed actor ID is NOT a PSID. Only the Send API recipient_id can link the reply to Messenger.
      const createdAt = (comment.created_time ?? entry.time ?? 0) * 1000;
      if (!maySendPrivateReply(createdAt)) continue;
      const eventId = `comment:${page.page_id}:${comment.comment_id}`;
      if (!await claimEvent(db, page.page_id, eventId)) continue;
      let leadId: string | null = null;
      try {
        const inserted = await db.from('chatbot_leads').insert({ page_id: page.page_id, nome: comment.from.name ?? null, comentario_original: comment.message, comment_id: comment.comment_id, consent_prompt: config.mensagem_privada, created_at: new Date(createdAt).toISOString() }).select('id').single();
        if (inserted.error) throw new Error(inserted.error.message);
        leadId = inserted.data.id;
        const result = await graph(`${page.page_id}/messages`, token, privateReplyPayload(comment.comment_id, config.mensagem_privada));
        const recipient = z.string().regex(/^\d{1,120}$/).safeParse(result['recipient_id']);
        if (!recipient.success) throw new Error('A Meta não retornou o PSID do destinatário; confirmação não será associada por suposição.');
        const update = await db.from('chatbot_leads').update({ psid: recipient.data, private_reply_at: new Date().toISOString() }).eq('id', leadId);
        if (update.error) throw new Error(update.error.message);
        await completeEvent(db, eventId);
      } catch (error) {
        const message = safeMetaError(error, [token, credentials.appSecret]);
        if (leadId) await db.from('chatbot_leads').update({ error_message: message }).eq('id', leadId);
        await completeEvent(db, eventId, message);
        await db.from('facebook_connected_pages').update({ last_error: message }).eq('page_id', page.page_id);
      }
    }
    for (const event of entry.messaging ?? []) {
      if (!event.message || event.message.is_echo || !event.message.text || event.recipient.id !== page.page_id || event.sender.id === page.page_id) continue;
      const eventId = `message:${page.page_id}:${event.message.mid}`;
      if (!await claimEvent(db, page.page_id, eventId)) continue;
      try {
        const receivedAt = new Date(event.timestamp).toISOString();
        const leads = await db.from('chatbot_leads').select('*').eq('page_id', page.page_id).eq('psid', event.sender.id).lte('created_at', receivedAt);
        if (leads.error) throw new Error(leads.error.message);
        const rows = leads.data ?? [];
        const recorded = await db.from('chatbot_received_messages').insert({ page_id: page.page_id, psid: event.sender.id, message_id: event.message.mid, text: event.message.text, received_at: receivedAt, lead_id: rows[0]?.id ?? null });
        if (recorded.error) throw new Error(recorded.error.message);
        const decision = consentDecision(event.message.text, config);
        if (decision && rows.length && (page.responses_enabled || decision === 'recusado')) {
          const eligible = rows.filter(lead => decision === 'recusado' ? lead.status !== 'recusado' : lead.status === 'aguardando_confirmacao' && Boolean(lead.private_reply_at) && Date.parse(lead.private_reply_at ?? '') <= event.timestamp);
          const ids = eligible.map(row => row.id);
          if (ids.length) {
            const update = await db.from('chatbot_leads').update(decision === 'confirmado'
              ? { status: decision, confirmed_at: receivedAt, confirmation_text: event.message.text }
              : { status: decision, refused_at: receivedAt })
              .in('id', ids).in('status', decision === 'confirmado' ? ['aguardando_confirmacao'] : ['aguardando_confirmacao', 'confirmado']).select('id');
            if (update.error) throw new Error(update.error.message);
            // Consent is saved before the acknowledgement. No automatic retries of uncertain sends.
            if (decision === 'confirmado' && update.data?.length && Date.now() - event.timestamp <= 24 * 3600000) {
              await graph(`${page.page_id}/messages`, token, { recipient: { id: event.sender.id }, messaging_type: 'RESPONSE', message: { text: config.mensagem_confirmacao } });
            }
          }
        }
        await completeEvent(db, eventId);
      } catch (error) {
        const message = safeMetaError(error, [token, credentials.appSecret]);
        await completeEvent(db, eventId, message);
        await db.from('facebook_connected_pages').update({ last_error: message }).eq('page_id', page.page_id);
      }
    }
  }
}

export async function handleChatbotWebhook(request: Request, secrets: Credentials & { verifyToken: string }) {
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  if (request.method === 'GET') {
    const params = new URL(request.url).searchParams;
    if (params.get('hub.mode') !== 'subscribe' || params.get('hub.verify_token') !== secrets.verifyToken || !params.has('hub.challenge')) return new Response('Forbidden', { status: 403, headers });
    return new Response(params.get('hub.challenge'), { headers });
  }
  const body = await request.text();
  if (new TextEncoder().encode(body).byteLength > 1024 * 1024) return new Response('Payload too large', { status: 413, headers });
  if (!await verifyFacebookSignature(body, request.headers.get('x-hub-signature-256'), secrets.appSecret)) return new Response('Forbidden', { status: 403, headers });
  let parsed;
  try { parsed = chatbotWebhookSchema.safeParse(JSON.parse(body)); } catch { return new Response('Invalid JSON', { status: 400, headers }); }
  if (!parsed.success) return new Response('Invalid event', { status: 400, headers });
  try {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    await processChatbotEvents(supabaseAdmin, parsed.data, secrets);
    return new Response('EVENT_RECEIVED', { headers });
  } catch (error) {
    console.error('Webhook Facebook: falha interna.', safeMetaError(error, [secrets.appSecret, secrets.encryptionKey]));
    return new Response('Temporary processing failure', { status: 503, headers });
  }
}