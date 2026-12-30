import { createFileRoute } from '@tanstack/react-router';
import { adminHead } from '@/components/admin/admin-shared';
import { AdminComments } from '@/components/admin/AdminComments';
import { adminCommentsQuery } from '@/lib/blog-comments.queries';

const statusOf = (search: { status?: 'aprovados' }) => search.status === 'aprovados' ? 'approved' as const : 'pending' as const;

export const Route = createFileRoute('/_authenticated/admin/comentarios')({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { status?: 'aprovados' } => search['status'] === 'aprovados' ? { status: 'aprovados' } : {},
  loaderDeps: ({ search }) => ({ status: statusOf(search) }),
  head: () => adminHead('Comentários', 'Moderação dos comentários enviados nos artigos do blog.'),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(adminCommentsQuery(deps.status)),
  component: Page,
});

function Page() { return <AdminComments status={statusOf(Route.useSearch())} />; }
