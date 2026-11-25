import { z } from 'zod';

export const FACEBOOK_GRAPH_VERSION = 'v27.0';
export const FACEBOOK_STATUS = { agendado: 'Agendado', publicando: 'Publicando', publicado: 'Publicado', falhou: 'Falhou', cancelado: 'Cancelado' } as const;
const uploadedImagePath = /^\/api\/public\/blog-image\/[a-f0-9-]+\.webp$/;
function validImageUrl(value: string) {
  if (!value || uploadedImagePath.test(value)) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
}
export function resolveFacebookImage(uploaded: string, url: string) { return uploaded || url.trim(); }
export const facebookPostSchema = z.object({
  id: z.string().uuid().optional(),
  text: z.string().trim().min(1, 'Escreva o texto do post.').max(63206),
  image_url: z.string().trim().max(2048).refine(validImageUrl, 'Use uma URL de imagem HTTPS válida ou envie um arquivo.').default(''),
  link_url: z.string().max(2048).refine(v => !v || (() => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; } })(), 'Use um link HTTPS válido.').default(''),
  scheduled_at: z.string().datetime({ offset: true }).nullable(),
  publish_now: z.boolean(),
}).superRefine((v, ctx) => {
  if (!v.publish_now && (!v.scheduled_at || Date.parse(v.scheduled_at) <= Date.now())) ctx.addIssue({ code: 'custom', path: ['scheduled_at'], message: 'Escolha uma data e hora no futuro.' });
});
export type FacebookPostInput = z.input<typeof facebookPostSchema>;
export function facebookPayload(post: { text: string; image_url: string | null; link_url: string | null }) {
  if (post.image_url) return { endpoint: 'photos', body: { url: uploadedImagePath.test(post.image_url) ? `https://compareecompre.com${post.image_url}` : post.image_url, caption: [post.text, post.link_url].filter(Boolean).join('\n\n'), published: 'true' } };
  return { endpoint: 'feed', body: { message: post.text, ...(post.link_url ? { link: post.link_url } : {}), published: 'true' } };
}

/** One retry for a rejected request. Ambiguous transport failures must be reconciled first. */
export async function publishWithRetry(send: () => Promise<string>, reconcile: () => Promise<string | null>, wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))) {
  try { return await send(); } catch (error) {
    if (!(error instanceof FacebookRejectedError)) {
      const existing = await reconcile();
      if (existing) return existing;
    }
    await wait(1000);
    return send();
  }
}
export class FacebookRejectedError extends Error {}
export function redactFacebookError(error: unknown, token: string) {
  const message = error instanceof Error ? error.message : String(error);
  return (token ? message.split(token).join('[credencial removida]') : message).replace(/access_token=[^\s&]+/gi, 'access_token=[removido]').slice(0, 4000);
}