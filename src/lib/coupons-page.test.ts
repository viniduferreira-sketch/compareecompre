import { describe, expect, it } from 'vitest';
import { couponsLinkVisible, couponsPageIndexable } from './coupons-page';
import { blogListHead } from './blog-public';

describe('página de cupons vazia', () => {
  it('sem cupons ativos fica fora do Google e do menu', () => {
    expect(couponsPageIndexable(0)).toBe(false);
    expect(couponsLinkVisible(0)).toBe(false);
  });
  it('com cupons ativos volta ao menu e ao Google, exceto no filtro por loja', () => {
    expect(couponsLinkVisible(3)).toBe(true);
    expect(couponsPageIndexable(3)).toBe(true);
    expect(couponsPageIndexable(3, 'kabum')).toBe(false);
  });
});

describe('buscas do blog (?q=)', () => {
  it('ficam noindex, follow com canônica na URL limpa', () => {
    const head = blogListHead('Blog', '/blog', 2, 'air fryer');
    expect(head.meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
    expect(head.links).toEqual([{ rel: 'canonical', href: 'https://compareecompre.com/blog' }]);
  });
  it('sem busca a lista continua indexável', () => {
    expect(blogListHead('Blog', '/blog').meta).not.toContainEqual({ name: 'robots', content: 'noindex, follow' });
  });
});
