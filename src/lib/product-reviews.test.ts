import { describe, expect, it } from 'vitest';
import { reviewErrorMessage, reviewSchema, reviewSummary, solvedPercent } from './product-reviews';

const base = { productId: 'awin-1-2', rating: 5, solved: 'yes' as const, name: 'Ana', confirmed: true };

describe('avaliações de produtos', () => {
  it('aceita avaliação sem comentário', () => {
    expect(reviewSchema.parse(base).comment).toBe('');
  });
  it('exige nota de 1 a 5', () => {
    expect(reviewSchema.safeParse({ ...base, rating: 0 }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...base, rating: 6 }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...base, rating: 1 }).success).toBe(true);
  });
  it('exige a resposta Sim, Em parte ou Não', () => {
    expect(reviewSchema.safeParse({ ...base, solved: '' }).success).toBe(false);
    for (const solved of ['yes', 'partly', 'no']) expect(reviewSchema.safeParse({ ...base, solved }).success).toBe(true);
  });
  it('comentário é opcional, mas quando escrito tem de 10 a 1.000 caracteres', () => {
    expect(reviewSchema.safeParse({ ...base, comment: 'curto' }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...base, comment: 'a'.repeat(10) }).success).toBe(true);
    expect(reviewSchema.safeParse({ ...base, comment: 'a'.repeat(1000) }).success).toBe(true);
    expect(reviewSchema.safeParse({ ...base, comment: 'a'.repeat(1001) }).success).toBe(false);
  });
  it('nome tem de 2 a 60 caracteres', () => {
    expect(reviewSchema.safeParse({ ...base, name: 'A' }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...base, name: 'a'.repeat(60) }).success).toBe(true);
    expect(reviewSchema.safeParse({ ...base, name: 'a'.repeat(61) }).success).toBe(false);
  });
  it('exige a confirmação de compra', () => {
    expect(reviewSchema.safeParse({ ...base, confirmed: false }).success).toBe(false);
  });
  it('bloqueia HTML no nome e no comentário, mas não o sinal de menor', () => {
    expect(reviewSchema.safeParse({ ...base, name: '<b>Ana</b>' }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...base, comment: 'Veja <a href="x">aqui</a> agora' }).success).toBe(false);
    expect(reviewSchema.safeParse({ ...base, comment: 'Paguei < 1000 e valeu muito.' }).success).toBe(true);
  });
  it('não pede e-mail', () => {
    expect(Object.keys(reviewSchema.shape)).not.toContain('email');
  });
  it('calcula o percentual de quem respondeu Sim e nunca mostra zero avaliações', () => {
    expect(solvedPercent(2, 3)).toBe(67);
    expect(solvedPercent(0, 0)).toBeNull();
    expect(reviewSummary({ total: 0, average: null, solved_yes: 0, reviews: [] })).toEqual({ total: 0, average: null, solvedPercent: null, reviews: [] });
    expect(reviewSummary(null).total).toBe(0);
    const one = { id: 'x', author_name: 'Ana', rating: 4, solved: 'partly', comment: null, created_at: '2026-12-18T10:00:00Z' };
    expect(reviewSummary({ total: 1, average: 4, solved_yes: 0, reviews: [one] })).toMatchObject({ total: 1, average: 4, solvedPercent: 0 });
  });
  it('traduz as recusas do banco', () => {
    expect(reviewErrorMessage('review_rate_limit')).toContain('Aguarde');
    expect(reviewErrorMessage('review_duplicate')).toContain('já foi enviada');
  });
});
