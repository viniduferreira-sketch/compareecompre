import { queryOptions } from '@tanstack/react-query';
import { listBlogComments, listAdminComments } from './blog-comments.functions';

export const blogCommentsQuery = (slug: string) => queryOptions({ queryKey: ['public-blog', 'comments', slug], queryFn: () => listBlogComments({ data: { slug } }), staleTime: 30000 });
export const adminCommentsQuery = (status: 'pending' | 'approved') => queryOptions({ queryKey: ['admin', 'blog-comments', status], queryFn: () => listAdminComments({ data: { status } }) });
