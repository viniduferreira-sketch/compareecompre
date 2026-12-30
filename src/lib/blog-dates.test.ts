import { describe, expect, it } from 'vitest';
import { blogDatesLabel } from './blog-public';

describe('blogDatesLabel', () => {
  it('mostra só a publicação quando nunca foi atualizado depois de publicar', () => {
    const label = blogDatesLabel('2026-11-20T12:00:00Z', '2026-11-20T12:00:00Z');
    expect(label).toBe('Publicado em 20 de novembro de 2026');
    expect(label).not.toContain('atualizado');
  });

  it('esconde a atualização quando ela é anterior à publicação agendada', () => {
    const label = blogDatesLabel('2026-11-20T12:00:00Z', '2026-11-15T09:00:00Z');
    expect(label).toBe('Publicado em 20 de novembro de 2026');
    expect(label).not.toContain('atualizado');
  });

  it('mostra as duas datas quando a atualização é posterior à publicação', () => {
    const label = blogDatesLabel('2026-11-20T12:00:00Z', '2026-11-22T09:00:00Z');
    expect(label).toBe('Publicado em 20 de novembro de 2026 e atualizado em 22 de novembro de 2026');
  });

  it('mantém o rótulo de rascunho sem data de publicação', () => {
    expect(blogDatesLabel(null, '2026-11-22T09:00:00Z')).toBe('Rascunho · atualizado em 22 de novembro de 2026');
  });
});
