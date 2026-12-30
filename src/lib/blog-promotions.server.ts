import { latestByCategory, postsForTarget } from './blog-distribution';
import { publishedPosts, type DistributionRow } from './blog-distribution.server';
import type { BlogPromotionArticle } from './blog-promotions';

const toArticle = (post: DistributionRow): BlogPromotionArticle => ({
  id: post.id, titulo: post.titulo, slug: post.slug, resumo: post.resumo, imagem_url: post.imagem_url,
  imagem_alt: post.imagem_alt, publicado_em: post.publicado_em, category: post.category,
});

/** Homepage "Guias e Análises do Blog": the four most recent articles, each from a different category, with the author's name. */
export async function listHomeBlogPromotions() {
  const { db, posts } = await publishedPosts();
  const chosen = latestByCategory(posts, 4);
  const authorIds = [...new Set(chosen.flatMap(post => post.autor_id ? [post.autor_id] : []))];
  const authors = authorIds.length ? await db.from('autores').select('id,nome').in('id', authorIds) : { data: [], error: null };
  // A failed author read only leaves the name out; the articles still show.
  if (authors.error) console.error('Home blog authors unavailable', authors.error.message);
  return chosen.map(post => ({ ...toArticle(post), author: authors.data?.find(author => author.id === post.autor_id)?.nome ?? null }));
}

/** Category and subcategory pages ("Guias de compra"): the subcategory's articles, else the department's; up to four. */
export async function listListingGuides(department: string, type: string | null) {
  const { posts } = await publishedPosts();
  return postsForTarget(posts, { department, type }, 4).map(toArticle);
}

/** Product pages: the product's subcategory, else its department (never words of the product title). */
export async function listProductBlogPromotions(department: string | null, type: string | null) {
  if (!department) return [];
  const { posts } = await publishedPosts();
  return postsForTarget(posts, { department, type }, 3).map(toArticle);
}
