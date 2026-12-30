import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { CatalogRequest, FilterNode } from './catalog-filter';

const node: z.ZodType<FilterNode> = z.lazy(() => z.union([
  z.object({ and: z.array(node).max(200) }).strict(),
  z.object({ or: z.array(node).max(200) }).strict(),
  z.object({ not: node }).strict(),
  z.object({ f: z.string().min(1).max(60).regex(/^[\w.]+$/), v: z.string().max(400), op: z.enum(['=', '>', '>=', '<', '<=', '!=', 'range']).optional(), w: z.string().max(40).optional() }).strict(),
])) as z.ZodType<FilterNode>;

const request = z.object({
  q: z.string().max(120).optional(), where: node.optional(), boost: node.optional(), prefer: node.optional(), demote: node.optional(),
  order: z.enum(['relevance', 'price_asc', 'price_desc']).optional(),
  page: z.number().int().min(0).max(1000).optional(), limit: z.number().int().min(0).max(1000).optional(),
  distinct: z.boolean().optional(), facets: z.array(z.string().max(60)).max(40).optional(), maxValues: z.number().int().min(1).max(1000).optional(),
  attrs: z.array(z.string().max(60)).max(80).optional(), typo: z.boolean().optional(), counts: z.array(node).max(20).optional(), per: z.number().int().min(1).max(100).optional(),
}).strict();

/** Public product search: reads only the public catalogue from the site's own database. */
export const catalogSearch = createServerFn({ method: 'POST' })
  .inputValidator((input) => z.object({ requests: z.array(request).min(1).max(60) }).parse(input))
  .handler(async ({ data }) => {
    const [{ runCatalogRequests }, { internalCatalogRequests, publicCatalogResults }] = await Promise.all([import('./catalog-search.server'), import('./public-catalog')]);
    const results = await runCatalogRequests<Record<string, unknown>>(internalCatalogRequests(data.requests as CatalogRequest[]));
    // Partner networks, their links and IDs never leave the server (see public-catalog.ts).
    return { results: publicCatalogResults(results) as never };
  });
