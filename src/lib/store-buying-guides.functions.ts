import { createServerFn } from '@tanstack/react-start';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { postsForStore, postsForTarget, type Target } from './blog-distribution';

const target = z.object({ department: z.string().max(100), type: z.string().max(100).nullable().optional() });

/** Store pages: articles for the subcategories and departments the store stocks most. */
export const getStoreBuyingGuides = createServerFn({ method: 'GET' })
  .inputValidator((input: { targets: Target[] }) => z.object({ targets: z.array(target).max(8) }).parse(input))
  .handler(async ({ data }) => {
    const { publishedPosts, enrichDistributed } = await import('./blog-distribution.server');
    const { db, posts } = await publishedPosts();
    return enrichDistributed(db, postsForStore(posts, data.targets, 4));
  });
export const storeBuyingGuidesQuery = (targets: Target[]) => queryOptions({ queryKey: ['store-buying-guides-v2', targets], queryFn: () => getStoreBuyingGuides({ data: { targets } }), staleTime: 5 * 60_000 });

/** Subcategory pages: up to 4 of its own articles, else the parent department's, else none. */
export const getSubcategoryGuides = createServerFn({ method: 'GET' })
  .inputValidator((input: { department: string; type: string }) => z.object({ department: z.string().max(100), type: z.string().max(100) }).parse(input))
  .handler(async ({ data }) => {
    try {
      const { publishedPosts, enrichDistributed } = await import('./blog-distribution.server');
      const { db, posts } = await publishedPosts();
      return await enrichDistributed(db, postsForTarget(posts, data, 4));
    } catch (error) { console.error('Subcategory guides unavailable', error); return []; }
  });
export const subcategoryGuidesQuery = (department: string, type: string) => queryOptions({ queryKey: ['subcategory-guides', department, type], queryFn: () => getSubcategoryGuides({ data: { department, type } }), staleTime: 5 * 60_000 });
