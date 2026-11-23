import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { FACEBOOK_GRAPH_VERSION, FacebookRejectedError, facebookPayload, publishWithRetry, redactFacebookError } from './facebook-posts';

type Db = SupabaseClient<Database>;
export function facebookConfigured() { return Boolean(process.env['FACEBOOK_PAGE_ID'] && process.env['FACEBOOK_PAGE_ACCESS_TOKEN']); }

async function graph(path: string, token: string, body?: Record<string, string>) {
  const response = await fetch(`https://graph.facebook.com/${FACEBOOK_GRAPH_VERSION}/${path}`, {
    method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    ...(body ? { body: new URLSearchParams(body) } : {}), signal: AbortSignal.timeout(20_000), redirect: 'manual',
  });
  const raw = await response.text();
  let result: { id?: string; post_id?: string; error?: { message?: string }; data?: { id: string; message?: string }[] };
  try { result = JSON.parse(raw); } catch { throw new Error(`Facebook [${response.status}]: resposta ilegível; confirme na Página se o post foi publicado.`); }
  if (!response.ok || result.error) throw new FacebookRejectedError(`Facebook [${response.status}]: ${result.error?.message ?? raw}`);
  return result;
}

export async function sendFacebookPost(db: Db, id: string) {
  const page = process.env['FACEBOOK_PAGE_ID'], token = process.env['FACEBOOK_PAGE_ACCESS_TOKEN'];
  if (!page || !token) return { status: 'aguardando', reason: 'Configure FACEBOOK_PAGE_ID e FACEBOOK_PAGE_ACCESS_TOKEN para publicar.' };
  if (!/^\d+$/.test(page)) throw new Error('FACEBOOK_PAGE_ID precisa ser o identificador numérico da Página.');
  const claim = await db.rpc('claim_facebook_post', { _id: id });
  if (claim.error) throw new Error(claim.error.message);
  const post = claim.data?.[0];
  if (!post) return { status: 'aguardando', reason: 'Post cancelado, já reservado ou ainda fora do horário.' };
  const payload = facebookPayload(post);
  try {
    const postId = await publishWithRetry(async () => {
      const result = await graph(`${page}/${payload.endpoint}`, token, payload.body);
      const resultId = result.post_id ?? result.id;
      if (!resultId) throw new Error('Facebook não confirmou o identificador do post.');
      return resultId;
    }, async () => {
      // A lost response might have published successfully: read back before retrying.
      try {
        const since = Math.floor(Date.parse(post.attempted_at ?? post.created_at) / 1000) - 5;
        const recent = await graph(`${page}/published_posts?fields=id,message&since=${since}&limit=100`, token);
        const expected = payload.endpoint === 'photos' ? payload.body.caption : post.text;
        return recent.data?.find(p => p.message === expected)?.id ?? null;
      } catch (error) {
        throw new Error(`Não foi possível confirmar o resultado do envio; confira a Página antes de reenviar. ${redactFacebookError(error, token)}`);
      }
    });
    const result = await db.from('facebook_posts').update({ status: 'publicado', published_at: new Date().toISOString(), updated_at: new Date().toISOString(), facebook_post_id: postId, error_message: null }).eq('id', id).eq('status', 'publicando');
    if (result.error) throw new Error(`Publicado no Facebook (${postId}), mas o registro falhou: ${result.error.message}. Não reenvie.`);
    return { status: 'publicado', postId };
  } catch (error) {
    const message = redactFacebookError(error, token);
    console.error('Facebook post failed:', message);
    const saved = await db.from('facebook_posts').update({ status: 'falhou', error_message: message, updated_at: new Date().toISOString() }).eq('id', id).eq('status', 'publicando');
    if (saved.error) throw new Error(`Não foi possível registrar o resultado: ${saved.error.message}`);
    return { status: 'falhou', reason: message };
  }
}

export async function facebookTick(db: Db) {
  if (!facebookConfigured()) return { configured: false, processed: 0 };
  const due = await db.from('facebook_posts').select('id').eq('status', 'agendado').lte('scheduled_at', new Date().toISOString()).order('scheduled_at').limit(3);
  if (due.error) throw new Error(due.error.message);
  const outcomes = [];
  for (const post of due.data ?? []) outcomes.push(await sendFacebookPost(db, post.id));
  return { configured: true, processed: outcomes.length, outcomes };
}