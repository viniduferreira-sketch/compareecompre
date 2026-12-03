import { describe, expect, it } from 'vitest';
import { EDITORIAL_MIN_WORDS, applyEditorialRobots, countEditorialWords, isEditorialIndexable } from './page-editorial';

const words = (n: number) => Array.from({ length: n }, (_, i) => `palavra${i}`).join(' ');

describe('editorial indexing rule', () => {
  it('requires 150 words', () => expect(EDITORIAL_MIN_WORDS).toBe(150));
  it('149 words stay noindex', () => expect(isEditorialIndexable(words(149))).toBe(false));
  it('150 words become indexable', () => expect(isEditorialIndexable(words(150))).toBe(true));
  it('empty text is not indexable', () => expect(isEditorialIndexable('')).toBe(false));
  it('markdown syntax and link URLs do not count as words', () => expect(countEditorialWords('## Título\n\n- **um** [dois](https://exemplo.com/a/b/c)')).toBe(3));
  it('accented and hyphenated words count once', () => expect(countEditorialWords('guarda-chuva elétrico')).toBe(2));
  it('adds noindex, follow replacing any robots tag when not indexable', () => {
    const head = applyEditorialRobots({ meta: [{ title: 'x' }, { name: 'robots', content: 'index' }] }, false);
    expect(head.meta.filter(m => m['name'] === 'robots')).toEqual([{ name: 'robots', content: 'noindex, follow' }]);
  });
  it('keeps the head unchanged when indexable', () => {
    const meta = [{ title: 'x' }];
    expect(applyEditorialRobots({ meta }, true).meta).toBe(meta);
  });
});
