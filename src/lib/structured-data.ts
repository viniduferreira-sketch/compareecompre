/** Structured data (JSON-LD) builders shared by the public routes. Only facts the pages themselves show. */
export const SITE_ORIGIN = 'https://compareecompre.com';
export const SITE_NAME = 'Compare e Compre';
const absolute = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`);
const script = (data: Record<string, unknown>) => ({ type: 'application/ld+json', children: JSON.stringify({ '@context': 'https://schema.org', ...data }) });

/** Home: who publishes the site and where its search lives. */
export function homeStructuredData(logoPath: string) {
  return [
    script({ '@type': 'Organization', name: SITE_NAME, url: `${SITE_ORIGIN}/`, logo: absolute(logoPath) }),
    script({ '@type': 'WebSite', name: SITE_NAME, url: `${SITE_ORIGIN}/`, inLanguage: 'pt-BR',
      potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_ORIGIN}/busca?q={search_term_string}` }, 'query-input': 'required name=search_term_string' } }),
  ];
}

export function personStructuredData(person: { name: string; description: string; path: string; image?: string | null | undefined; jobTitle?: string; email?: string }) {
  return script({ '@type': 'Person', name: person.name, description: person.description, url: absolute(person.path),
    ...(person.jobTitle ? { jobTitle: person.jobTitle } : {}), ...(person.email ? { email: person.email } : {}),
    ...(person.image ? { image: absolute(person.image) } : {}), worksFor: { '@type': 'Organization', name: SITE_NAME, url: `${SITE_ORIGIN}/` } });
}

/** The page's own list, in the order shown; nothing when the list is empty. */
export function itemListStructuredData(name: string, items: ReadonlyArray<{ name: string; path: string }>, limit = 50) {
  const shown = items.slice(0, limit);
  if (!shown.length) return [];
  return [script({ '@type': 'ItemList', name, numberOfItems: shown.length,
    itemListElement: shown.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, url: absolute(item.path) })) })];
}
