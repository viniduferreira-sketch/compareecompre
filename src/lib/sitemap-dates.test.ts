import { describe, expect, it } from 'vitest';
import { blogCategoryStats, latestDate, staticPageLastmod } from './sitemap-dates';
import { isBlogCategoryIndexable, RETIRED_BLOG_CATEGORY_SLUGS, blogListHead } from './blog-public';

describe('sitemap dates', () => {
  it('fixed pages take the date of their own content', () => {
    const sources = { catalog: '2026-12-17T12:20:01Z', blog: '2026-12-18T09:00:00Z' };
    expect(staticPageLastmod('/politica-de-privacidade', sources)).toBe('2026-12-18');
    expect(staticPageLastmod('/quedas-de-preco', sources)).toBe('2026-12-17');
    expect(staticPageLastmod('/blog', sources)).toBe('2026-12-18T09:00:00Z');
    expect(staticPageLastmod('/', sources)).toBe('2026-12-18T09:00:00Z');
  });
  it('never publishes exact catalog operation timing on offer pages or the homepage', () => {
    const sources = { catalog: '2026-12-20T14:32:19Z' };
    for (const path of ['/', '/ofertas', '/quedas-de-preco', '/lojas-monitoradas']) {
      expect(staticPageLastmod(path, sources)).toBe('2026-12-20');
    }
  });
  it('never invents a date when the source is missing', () => {
    expect(staticPageLastmod('/ofertas', {})).toBeUndefined();
    expect(staticPageLastmod('/pagina-nova', { catalog: '2026-12-17T00:00:00Z' })).toBeUndefined();
    expect(latestDate(null, 'x', undefined)).toBeUndefined();
  });
  it('counts visible articles per blog category with the newest change', () => {
    const stats = blogCategoryStats([{ categoria_id: 'a', atualizado_em: '2026-11-01T00:00:00Z' }, { categoria_id: 'a', atualizado_em: '2026-12-01T00:00:00Z' }, { categoria_id: 'b', atualizado_em: null }, { categoria_id: null, atualizado_em: '2026-12-02T00:00:00Z' }]);
    expect(stats.get('a')).toEqual({ count: 2, lastmod: '2026-12-01T00:00:00Z' });
    expect(stats.get('b')).toEqual({ count: 1, lastmod: undefined });
  });
});

describe('blog categories', () => {
  it('a category with fewer than 3 published articles is noindex, follow; with 3 it is indexable again', () => {
    expect(isBlogCategoryIndexable(2)).toBe(false);
    expect(isBlogCategoryIndexable(3)).toBe(true);
    expect(blogListHead('Moda', '/blog/categoria/moda', 1, '', false).meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
    expect(blogListHead('Casa', '/blog/categoria/casa', 1, '', true).meta.some(m => 'name' in m && m.name === 'robots')).toBe(false);
  });
  it('merged categories redirect to the site departments', () => {
    expect(RETIRED_BLOG_CATEGORY_SLUGS).toEqual({ 'casa-e-cozinha': 'casa', 'moda-e-esporte': 'esportes', 'beleza-e-saude': 'beleza', audio: 'eletronicos', informatica: 'eletronicos', tvs: 'eletronicos' });
  });
});
