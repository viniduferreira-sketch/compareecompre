export const GENERAL_BLOG_GUIDES = [
  "como-saber-se-o-desconto-e-real",
  "como-saber-se-uma-loja-online-e-confiavel",
] as const;

export type BlogPromotionArticle = {
  id: string;
  titulo: string;
  slug: string;
  resumo: string;
  imagem_url: string;
  imagem_alt: string;
  publicado_em: string | null;
  category: { nome: string; slug: string } | null;
  /** Author name, filled only where the block shows it (homepage). */
  author?: string | null;
};

export type BlogPromotionCandidate = {
  id: string;
  slug: string;
  categoria_id: string | null;
  status: string;
  publicado_em: string | null;
};

export function isPromotableBlogPost(
  post: Pick<BlogPromotionCandidate, "status" | "publicado_em">,
  now = Date.now(),
) {
  if (post.status !== "publicado" || !post.publicado_em) return false;
  const publishedAt = Date.parse(post.publicado_em);
  return Number.isFinite(publishedAt) && publishedAt <= now;
}
