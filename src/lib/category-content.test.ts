import { expect, it } from 'vitest';
import { parseCategoryContent, categoryFaqHead, selectCategoryGuides, showCategoryContent, selectBuyingGuides, CATEGORY_BLOG_SLUGS } from './category-content';
import { GENERAL_BLOG_GUIDES } from './blog-promotions';
it('maps each requested category to the exact editorial categories', () => {
  expect(CATEGORY_BLOG_SLUGS).toEqual({ casa:['casa-e-cozinha'], eletronicos:['eletronicos','informatica','audio'], moda:['moda-e-esporte'], esportes:['moda-e-esporte'],beleza:['beleza-e-saude'],celulares:['celulares'],games:['games'] });
});
it('caps category articles at four and includes both general guides separately', () => {
  expect(selectBuyingGuides(['a','b','c','d','e'].map(s=>post(s)),GENERAL_BLOG_GUIDES.map(s=>post(s)),now).map(p=>p.slug)).toEqual(['a','b','c','d',...GENERAL_BLOG_GUIDES]);
});
it('hides empty guide collections and excludes private or future articles', () => {
  expect(selectBuyingGuides([post('draft','rascunho'),post('future','publicado','2027-01-01')],[],now)).toEqual([]);
});
it('shows editorial content on page one, including filtered page one, never page two or three', () => {
  expect(showCategoryContent()).toBe(true); expect(showCategoryContent(1)).toBe(true);
  expect(showCategoryContent(2)).toBe(false); expect(showCategoryContent(3)).toBe(false);
});
const now = Date.parse('2026-11-11T07:00:00Z');
const post = (slug: string, status = 'publicado', publicado_em: string | null = '2026-11-10T00:00:00Z') => ({ slug, status, publicado_em });
it('ignores missing, draft, scheduled, future and undated guide slugs', () => {
  const posts = [post('live'), post('draft', 'rascunho'), post('future', 'publicado', '2027-01-01T00:00:00Z'), post('scheduled', 'agendado'), post('undated', 'publicado', null)];
  expect(selectCategoryGuides(posts, ['missing', 'draft', 'future', 'scheduled', 'undated', 'live'], now).map(p => p.slug)).toEqual(['live']);
});
it('preserves requested guide order, deduplicates and caps at three', () => {
  expect(selectCategoryGuides(['a', 'b', 'c', 'd'].map(s => post(s)), ['c', 'c', 'a', 'b', 'd'], now).map(p => p.slug)).toEqual(['c', 'a', 'b']);
});
it('returns an empty selection when no requested post is public', () => {
  expect(selectCategoryGuides([post('draft', 'rascunho')], ['draft', 'missing'], now)).toEqual([]);
});
it('maps exactly the visible question and answer into FAQPage and safely escapes script content', () => {
  const scripts = categoryFaqHead({ slug: 'casa', introduction: '', guide_slugs: [], faq: [{ question: 'O preço inclui o frete?', answer: 'Confira na loja. </script>' }] });
  expect(JSON.parse(scripts[0]?.children || '{}').mainEntity[0]).toEqual({ '@type': 'Question', name: 'O preço inclui o frete?', acceptedAnswer: { '@type': 'Answer', text: 'Confira na loja. </script>' } });
  expect(scripts[0]?.children.includes('</script>')).toBe(false);
  expect(categoryFaqHead(null)).toEqual([]);
});it('drops invalid FAQ entries instead of failing the category page', () => {
  const row = { slug: 'casa', introduction: 'Texto', guide_slugs: ['a', 3], faq: [{ question: 'Q1', answer: 'A1' }, { question: '', answer: 'x' }, { question: 'Q3' }, 'texto solto', null] };
  expect(parseCategoryContent(row)).toEqual({ slug: 'casa', introduction: 'Texto', guide_slugs: ['a'], faq: [{ question: 'Q1', answer: 'A1' }] });
});
it('opens without FAQ when the stored FAQ is not a list', () => {
  expect(parseCategoryContent({ slug: 'eletronicos', introduction: 'x', faq: { question: 'Q' }, guide_slugs: [] })?.faq).toEqual([]);
  expect(parseCategoryContent({ slug: 'eletronicos', faq: 'inválido' })?.faq).toEqual([]);
  expect(parseCategoryContent(null)).toBeNull();
});
