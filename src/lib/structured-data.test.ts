import { describe, expect, it } from 'vitest';
import { homeStructuredData, itemListStructuredData, personStructuredData } from './structured-data';

const parse = (s: { children: string }) => JSON.parse(s.children) as Record<string, any>;

describe('structured data', () => {
  it('home declares the organisation (name, logo, URL) and a site search pointing at /busca?q=', () => {
    const [organization, website] = homeStructuredData('/logo.png').map(parse);
    expect(organization).toMatchObject({ '@type': 'Organization', name: 'Compare e Compre', url: 'https://compareecompre.com/', logo: 'https://compareecompre.com/logo.png' });
    expect(website?.['potentialAction'].target.urlTemplate).toBe('https://compareecompre.com/busca?q={search_term_string}');
    expect(website?.['potentialAction']['@type']).toBe('SearchAction');
  });
  it('author page declares a Person', () => {
    expect(parse(personStructuredData({ name: 'Eduardo Ferreira', description: 'Bio', path: '/autor/eduardo-ferreira' }))).toMatchObject({ '@type': 'Person', name: 'Eduardo Ferreira', url: 'https://compareecompre.com/autor/eduardo-ferreira' });
  });
  it('lists keep the page order with absolute addresses and are omitted when empty', () => {
    const [list] = itemListStructuredData('Blog', [{ name: 'A', path: '/blog/a' }, { name: 'B', path: '/blog/b' }]).map(parse);
    expect(list?.['itemListElement']).toEqual([{ '@type': 'ListItem', position: 1, name: 'A', url: 'https://compareecompre.com/blog/a' }, { '@type': 'ListItem', position: 2, name: 'B', url: 'https://compareecompre.com/blog/b' }]);
    expect(itemListStructuredData('Blog', [])).toEqual([]);
  });
});
