import { describe, expect, it } from 'vitest';
import { pageAllowsAds } from './ad-pages';

describe('pages with ads', () => {
  it('allows pages with our own text', () => {
    for (const path of ['/', '/blog', '/blog/como-escolher-monitor', '/autor/eduardo-ferreira', '/categoria/eletronicos', '/quedas-de-preco', '/sobre-nos', '/como-comparamos']) expect(pageAllowsAds(path)).toBe(true);
  });
  it('keeps ads off product, search, store, comparison, forms and legal pages', () => {
    for (const path of ['/produto/fone-abc-8y71vdxakjr4', '/busca', '/comparar', '/loja/kabum', '/ofertas', '/contato', '/termos-de-uso', '/politica-de-privacidade', '/blogueiro', '/admin']) expect(pageAllowsAds(path)).toBe(false);
  });
});
