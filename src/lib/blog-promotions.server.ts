import { latestByCategory, postsForTarget } from './blog-distribution';
import { publishedPosts, type DistributionRow } from './blog-distribution.server';
import type { BlogPromotionArticle } from './blog-promotions';

const toArticle = (post: DistributionRow): BlogPromotionArticle => ({
  id: post.id, titulo: post.titulo, slug: post.slug, resumo: post.resumo, imagem_url: post.imagem_url,
  imagem_alt: post.imagem_alt, publicado_em: post.publicado_em, category: post.category,
});

/** Homepage "Guias de compra": the six most recent articles, each from a different category. */
export async function listHomeBlogPromotions() {
  const { posts } = await publishedPosts();
  return latestByCategory(posts, 6).map(toArticle);
}

/** Product pages: the product's subcategory, else its department (never words of the product title). */
export async function listProductBlogPromotions(department: string | null, type: string | null) {
  if (!department) return [];
  const { posts } = await publishedPosts();
  return postsForTarget(posts, { department, type }, 3).map(toArticle);
}
