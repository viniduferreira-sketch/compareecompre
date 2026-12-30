import { z } from 'zod';

/** Moderated buyer reviews of products: rules shared by the public form, the server and the tests. */
export const REVIEW_NAME_MIN = 2;
export const REVIEW_NAME_MAX = 60;
export const REVIEW_COMMENT_MIN = 10;
export const REVIEW_COMMENT_MAX = 1000;
export const REVIEW_PAGE_SIZE = 5;
export const REVIEW_SENT_MESSAGE = 'Obrigado! Sua avaliação vai aparecer depois de revisada.';
export const REVIEW_CONFIRMATION = 'Confirmo que comprei este produto e que esta avaliação é minha opinião sincera';
export const REVIEW_COMMENT_PLACEHOLDER = 'Conte como foi sua experiência: qualidade, entrega, se valeu o preço';

export const SOLVED_VALUES = ['yes', 'partly', 'no'] as const;
export type Solved = (typeof SOLVED_VALUES)[number];
export const SOLVED_OPTIONS: Record<Solved, string> = { yes: 'Sim', partly: 'Em parte', no: 'Não' };
/** How one buyer's answer reads next to their review. */
export const SOLVED_ANSWERS: Record<Solved, string> = { yes: 'Resolveu o que precisava', partly: 'Resolveu em parte', no: 'Não resolveu o que precisava' };
const isSolved = (value: unknown): value is Solved => typeof value === 'string' && (SOLVED_VALUES as readonly string[]).includes(value);

/** An opening or closing tag, comment or doctype; "preço < 100" stays allowed. */
const HTML = /<\s*\/?\s*[a-zA-Z!]/;
const noHtml = (label: string) => [(v: string) => !HTML.test(v), `${label} não pode conter HTML.`] as const;

const productId = z.string().trim().min(1).max(260);

export const reviewSchema = z.object({
  productId,
  rating: z.number().int().refine((v) => v >= 1 && v <= 5, 'Escolha uma nota de 1 a 5 estrelas.'),
  solved: z.custom<Solved>(isSolved, 'Responda se o produto resolveu o que você precisava.'),
  /** Optional; when written it needs a minimum length, so one-word noise is not published. */
  comment: z.string().trim().max(REVIEW_COMMENT_MAX, `Comentário muito longo (máx. ${REVIEW_COMMENT_MAX} caracteres).`)
    .refine((v) => v.length === 0 || v.length >= REVIEW_COMMENT_MIN, `Escreva pelo menos ${REVIEW_COMMENT_MIN} caracteres no comentário ou deixe-o em branco.`)
    .refine(...noHtml('O comentário')).default(''),
  name: z.string().trim().min(REVIEW_NAME_MIN, 'Informe seu nome.').max(REVIEW_NAME_MAX, 'Nome muito longo.').refine(...noHtml('O nome')),
  confirmed: z.boolean().refine((v) => v, 'Marque a caixa confirmando que comprou o produto.'),
  /** Honeypot: people never see it, so any value means an automatic sender. */
  website: z.string().max(500).default(''),
});
export type ReviewInput = z.input<typeof reviewSchema>;

export const reviewProductSchema = z.object({ productId });
export const reviewStatsSchema = z.object({ ids: z.array(productId).max(100) });

export type PublicReview = { id: string; author_name: string; rating: number; solved: Solved; comment: string | null; created_at: string };
export type ReviewSummary = { total: number; average: number | null; solvedPercent: number | null; reviews: PublicReview[] };
export type ReviewStat = { total: number; average: number };
export type AdminReview = PublicReview & { object_id: string; product_key: string; product_title: string; source: string | null; status: string; approved_at: string | null };

const publicReview = z.object({ id: z.string(), author_name: z.string(), rating: z.number(), solved: z.custom<Solved>(isSolved), comment: z.string().nullable(), created_at: z.string() });
const publicPayload = z.object({ total: z.number(), average: z.number().nullable(), solved_yes: z.number(), reviews: z.array(publicReview) });

/** Share of buyers who answered "Sim"; null without reviews, so the page never shows a percentage of nothing. */
export const solvedPercent = (yes: number, total: number) => total > 0 ? Math.round((yes / total) * 100) : null;

/** Database answer (product_reviews_public) as the page uses it; anything unexpected reads as "no reviews". */
export function reviewSummary(payload: unknown): ReviewSummary {
  const parsed = publicPayload.safeParse(payload);
  if (!parsed.success || parsed.data.total < 1) return { total: 0, average: null, solvedPercent: null, reviews: [] };
  const { total, average, solved_yes, reviews } = parsed.data;
  return { total, average, solvedPercent: solvedPercent(solved_yes, total), reviews };
}

/** Database refusals (see guard_product_review_insert) in the visitor's words. */
export function reviewErrorMessage(dbMessage: string) {
  if (dbMessage.includes('review_rate_limit')) return 'Muitas avaliações enviadas agora há pouco. Aguarde um minuto e tente de novo.';
  if (dbMessage.includes('review_duplicate')) return 'Esta avaliação já foi enviada para este produto.';
  if (dbMessage.includes('review_product_unavailable')) return 'Este produto não aceita avaliações.';
  return 'Não foi possível enviar sua avaliação agora. Tente de novo em instantes.';
}

export const reviewCountLabel = (total: number) => total === 1 ? '1 avaliação' : `${total} avaliações`;
export const reviewAverageLabel = (average: number) => average.toFixed(1).replace('.', ',');
export const reviewDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
