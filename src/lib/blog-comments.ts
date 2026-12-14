import { z } from 'zod';

/** Moderated blog comments: rules shared by the public form, the server and the tests. */
export const COMMENT_NAME_MIN = 2;
export const COMMENT_NAME_MAX = 80;
export const COMMENT_MIN = 5;
export const COMMENT_MAX = 2000;
export const COMMENT_REPLY_MAX = 4000;
export const COMMENT_AUTHOR_BADGE = 'Autor — Eduardo Ferreira';
export const COMMENT_SENT_MESSAGE = 'Comentário enviado! Ele ficará visível aqui depois da aprovação.';

/** An opening or closing tag, comment or doctype; "preço < 100" stays allowed. */
const HTML = /<\s*\/?\s*[a-zA-Z!]/;
export const hasHtml = (text: string) => HTML.test(text);
const noHtml = (label: string) => [(v: string) => !hasHtml(v), `${label} não pode conter HTML.`] as const;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(200);

export const commentSchema = z.object({
  slug,
  name: z.string().trim().min(COMMENT_NAME_MIN, 'Informe seu nome.').max(COMMENT_NAME_MAX, 'Nome muito longo.').refine(...noHtml('O nome')),
  email: z.union([z.literal(''), z.string().trim().email('E-mail inválido.').max(255, 'E-mail muito longo.')]).default(''),
  content: z.string().trim().min(COMMENT_MIN, `Escreva pelo menos ${COMMENT_MIN} caracteres.`).max(COMMENT_MAX, `Comentário muito longo (máx. ${COMMENT_MAX} caracteres).`).refine(...noHtml('O comentário')),
  /** Honeypot: people never see it, so any value means an automatic sender. */
  website: z.string().max(500).default(''),
});
export type CommentInput = z.input<typeof commentSchema>;

export const commentSlugSchema = z.object({ slug });

/** What visitors receive: never the e-mail. */
export type PublicComment = { id: string; author_name: string; content: string; created_at: string; admin_reply: string | null; admin_replied_at: string | null };
export const PUBLIC_COMMENT_COLUMNS = 'id,author_name,content,created_at,admin_reply,admin_replied_at';

export type AdminComment = { id: string; post_slug: string; post_title: string | null; author_name: string; author_email: string | null; content: string; status: string; admin_reply: string | null; admin_replied_at: string | null; created_at: string; approved_at: string | null };

export const moderationSchema = z.object({
  id: z.string().uuid(),
  approve: z.boolean().default(false),
  reply: z.string().trim().max(COMMENT_REPLY_MAX, 'Resposta muito longa.').refine(...noHtml('A resposta')).optional(),
});

/** Database refusals (see guard_blog_comment_insert) in the visitor's words. */
export function commentErrorMessage(dbMessage: string) {
  if (dbMessage.includes('comment_rate_limit')) return 'Muitos comentários enviados agora há pouco. Aguarde um minuto e tente de novo.';
  if (dbMessage.includes('comment_duplicate')) return 'Este comentário já foi enviado neste artigo.';
  if (dbMessage.includes('comment_post_unavailable')) return 'Este artigo não aceita comentários.';
  return 'Não foi possível enviar seu comentário agora. Tente de novo em instantes.';
}

export const commentDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
