import { describe, expect, it } from 'vitest';
import { departmentMatch, latestByCategory, postType, postsForStore, postsForTarget, storeTargets, type DistributablePost } from './blog-distribution';
import { classifyProduct } from './product-taxonomy';
import { isExternalHref, sanitizeArticle } from './blog-sanitize';

let n = 0;
const post = (titulo: string, categorySlug: string, day = 1): DistributablePost => ({ id: `p${++n}`, titulo, categorySlug, categoria_id: categorySlug, publicado_em: `2026-11-${String(day).padStart(2, '0')}T12:00:00Z` });

const running = post('Melhor tênis de corrida: como escolher', 'moda-e-esporte', 5);
const pet = post('Como escolher ração para cachorro', 'casa', 4);
const sofa = post('Como escolher sofá para sala pequena', 'casa-e-cozinha', 3);
const fryer = post('Melhor air fryer: como escolher', 'casa-e-cozinha', 2);
const ball = post('Bola de futebol: como escolher', 'esportes', 6);
const all = [running, pet, sofa, fryer, ball];

describe('blog distribution', () => {
  it('a tennis ball product never receives a shoe guide', () => {
    const { department, type } = classifyProduct({ title: 'Bolinha de tênis Wilson Championship tubo com 3' });
    expect(type).not.toBe('Tênis');
    expect(postsForTarget(all, { department, type }).map(p => p.id)).not.toContain(running.id);
  });
  it('subcategory shows its own articles first, else the parent department, else nothing', () => {
    expect(postType(running)).toBe('Tênis');
    expect(postsForTarget(all, { department: 'Moda', type: 'Tênis' })).toEqual([running]);
    expect(postsForTarget(all, { department: 'Casa', type: 'Geladeiras e freezers' }).map(p => p.id)).toEqual([pet.id, sofa.id, fryer.id]);
    expect(postsForTarget(all, { department: 'Automotivo', type: 'Som automotivo' })).toEqual([]);
    expect(postsForTarget([...Array(6)].map((_, i) => post('Tênis casual: como escolher', 'moda', i + 1)), { department: 'Moda', type: 'Tênis' })).toHaveLength(4);
  });
  it('blog categories map to site departments: Moda e esporte → Moda and Esportes, Áudio → Eletrônicos, Beleza e Saúde → Beleza', () => {
    const tips = post('Rotina de cuidados: por onde começar', 'beleza-e-saude', 7), sound = post('Som em casa: por onde começar', 'audio', 7);
    expect(postsForTarget([...all, tips, sound], { department: 'Esportes' }).map(p => p.id)).toEqual([ball.id, running.id]);
    expect(postsForTarget([...all, tips, sound], { department: 'Moda' }).map(p => p.id)).toEqual([running.id]);
    expect(postsForTarget([...all, tips, sound], { department: 'Beleza' })).toEqual([tips]);
    expect(postsForTarget([...all, tips, sound], { department: 'Eletrônicos' })).toEqual([sound]);
  });
  it('general articles (Dicas de economia, Comparativos) reach a department only through their tags', () => {
    const tip = post('À vista ou parcelado sem juros: qual vale mais', 'dicas-de-economia', 8);
    const versus: DistributablePost = { ...post('Qual vale mais a pena em 2026', 'comparativos', 9), tags: ['furadeira de impacto', 'parafusadeira'] };
    expect(departmentMatch(tip, 'Casa')).toBe(0);
    expect(postsForTarget([tip, versus], { department: 'Ferramentas e Construção' })).toEqual([versus]);
    expect(postsForTarget([tip, versus], { department: 'Ferramentas e Construção', type: 'Ferramentas' })).toEqual([versus]);
    expect(postsForTarget([tip, versus], { department: 'Beleza' })).toEqual([]);
  });
  it('a store gets articles of the subcategories it stocks most (pet store → pet)', () => {
    const targets = storeTargets({ 'Casa > Pets': 900, 'Casa > Decoração': 20 });
    expect(postsForStore(all, targets)[0]).toBe(pet);
    expect(postsForStore(all, storeTargets({ 'Esportes > Bolas': 50 }))[0]?.categorySlug).toBe('esportes');
  });
  it('homepage takes the six newest articles from different categories', () => {
    const extra = [post('A', 'games', 9), post('B', 'games', 8), post('C', 'audio', 7), post('D', 'tvs', 7), post('E', 'celulares', 1)];
    const picked = latestByCategory([...all, ...extra]);
    expect(picked).toHaveLength(6);
    expect(new Set(picked.map(p => p.categoria_id)).size).toBe(6);
    expect(picked[0]?.titulo).toBe('A');
  });
  it('external article links get rel="nofollow noopener"; internal links do not', () => {
    expect(isExternalHref('https://www.promobit.com.br/x')).toBe(true);
    expect(isExternalHref('https://compareecompre.com/blog')).toBe(false);
    expect(isExternalHref('/categoria/casa')).toBe(false);
    expect(sanitizeArticle('<a href="https://www.zoom.com.br" rel="dofollow">z</a>')).toContain('rel="nofollow noopener"');
    expect(sanitizeArticle('<a href="/blog">b</a>')).not.toContain('nofollow');
  });
});
