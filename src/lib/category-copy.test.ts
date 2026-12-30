import { describe, expect, it } from 'vitest';
import { COUPONS_COPY, DROPS_COPY, OFFERS_COPY, copySegments, stripCopyLinks } from './category-copy';

const GUIDE = '/blog/como-saber-se-o-desconto-e-real';

describe('quedas-de-preco editorial copy', () => {
  it('uses the same checklist title as /ofertas', () => {
    expect(DROPS_COPY.checklistTitle).toBe('Como usar esta página');
    expect(DROPS_COPY.checklistTitle).toBe(OFFERS_COPY.checklistTitle);
  });

  it('has the four approved tips, the last one linking to the discount guide', () => {
    expect(DROPS_COPY.checklist).toHaveLength(4);
    expect(DROPS_COPY.checklist[0]).toBe('Filtre por categoria para comparar produtos parecidos.');
    expect(DROPS_COPY.checklist[1]).toBe('Confira a data da mudança: quedas muito antigas podem já ter voltado ao preço normal.');
    expect(DROPS_COPY.checklist[2]).toBe('Abra a página da loja e confirme o preço final antes de comprar.');
    const link = copySegments(DROPS_COPY.checklist[3] ?? '').find(part => part.href);
    expect(link?.href).toBe(GUIDE);
    expect(link?.text).toBe('Como saber se o desconto é real');
  });

  it('has exactly the three approved questions, in order', () => {
    expect(DROPS_COPY.faq.map(item => item.question)).toEqual([
      'Posso ser avisado quando um produto específico cair de preço?',
      'Queda de preço é a mesma coisa que oferta?',
      'Por que um produto some dessa lista de um dia para o outro?',
    ]);
    expect(DROPS_COPY.faq[1]?.answer).toContain('comparando o valor atual com o de 7 dias atrás');
    expect(DROPS_COPY.faq[2]?.answer).toContain('mostramos só quedas ainda vigentes');
  });
});

describe('cupons editorial copy', () => {
  it('keeps the approved introduction paragraph', () => {
    expect(COUPONS_COPY.introduction).toBe(
      'Reunimos aqui cupons de desconto de lojas parceiras, verificados manualmente antes de entrar no site. Cada cupom mostra o código, o desconto, a validade e quando conferimos pela última vez. Sempre teste o código no carrinho da loja antes de finalizar a compra.',
    );
  });

  it('uses the same checklist title as /ofertas, with four tips and the guide link', () => {
    expect(COUPONS_COPY.checklistTitle).toBe('Como usar esta página');
    expect(COUPONS_COPY.checklist).toHaveLength(4);
    expect(COUPONS_COPY.checklist[0]).toBe('Copie o código e cole no campo de cupom no carrinho da loja.');
    const link = copySegments(COUPONS_COPY.checklist[3] ?? '').find(part => part.href);
    expect(link?.href).toBe(GUIDE);
  });

  it('has exactly the three approved questions, in order', () => {
    expect(COUPONS_COPY.faq.map(item => item.question)).toEqual([
      'O cupom funciona em qualquer produto da loja?',
      'Por que às vezes aparece pouco cupom disponível?',
      'O desconto do cupom soma com o preço que já está em oferta?',
    ]);
    expect(COUPONS_COPY.faq[2]?.answer).toContain('confirme no carrinho da loja');
  });
});

describe('structured data safety', () => {
  it('strips the guide link markup from FAQ answers', () => {
    expect(stripCopyLinks(DROPS_COPY.checklist[3] ?? '')).toBe('Para aprender a identificar desconto falso, veja o guia Como saber se o desconto é real.');
  });
});

import { CATEGORY_COPY as NEW_COPY } from './category-copy';
describe('new department copy', () => {
  it.each(['alimentos-e-bebidas','brinquedos','automotivo','ferramentas-e-construcao','livros-e-papelaria'])('%s has intro, 6 checklist tips and 5 FAQ', (slug) => {
    const c = NEW_COPY[slug]; expect(c?.introduction.length).toBeGreaterThan(50); expect(c?.checklist).toHaveLength(6); expect(c?.faq).toHaveLength(5);
  });
});
