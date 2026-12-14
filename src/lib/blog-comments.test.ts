import { describe, expect, it } from 'vitest';
import { commentSchema, commentErrorMessage, moderationSchema, PUBLIC_COMMENT_COLUMNS } from './blog-comments';

const base = { slug: 'guia-de-compra', name: 'Ana', content: 'Gostei muito do guia.' };

describe('comentários do blog', () => {
  it('aceita comentário sem e-mail e com e-mail', () => {
    expect(commentSchema.parse(base).email).toBe('');
    expect(commentSchema.parse({ ...base, email: 'ana@exemplo.com' }).email).toBe('ana@exemplo.com');
  });
  it('exige nome e comentário dentro dos limites', () => {
    expect(commentSchema.safeParse({ ...base, name: ' ' }).success).toBe(false);
    expect(commentSchema.safeParse({ ...base, content: 'oi' }).success).toBe(false);
    expect(commentSchema.safeParse({ ...base, content: 'a'.repeat(2001) }).success).toBe(false);
    expect(commentSchema.safeParse({ ...base, email: 'nao-e-email' }).success).toBe(false);
  });
  it('bloqueia HTML e scripts, mas não o sinal de menor', () => {
    expect(commentSchema.safeParse({ ...base, content: 'Olá <script>alert(1)</script>' }).success).toBe(false);
    expect(commentSchema.safeParse({ ...base, content: 'Veja <a href="x">aqui</a>' }).success).toBe(false);
    expect(commentSchema.safeParse({ ...base, name: '<b>Ana</b>' }).success).toBe(false);
    expect(commentSchema.safeParse({ ...base, content: 'Achei por menos: preço < 1000 e > 500.' }).success).toBe(true);
    expect(moderationSchema.safeParse({ id: crypto.randomUUID(), reply: '<img src=x>' }).success).toBe(false);
  });
  it('nunca inclui o e-mail nas colunas públicas', () => {
    expect(PUBLIC_COMMENT_COLUMNS).not.toContain('email');
  });
  it('traduz as recusas do banco', () => {
    expect(commentErrorMessage('comment_rate_limit')).toContain('Aguarde');
    expect(commentErrorMessage('comment_duplicate')).toContain('já foi enviado');
  });
});
