import { createFileRoute } from '@tanstack/react-router';
import { adminHead } from '@/components/admin/admin-shared';
import { AdminReviews } from '@/components/admin/AdminReviews';
import { adminReviewsQuery } from '@/lib/product-reviews.queries';

const statusOf = (search: { status?: 'aprovadas' }) => search.status === 'aprovadas' ? 'approved' as const : 'pending' as const;

export const Route = createFileRoute('/_authenticated/admin/avaliacoes')({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { status?: 'aprovadas' } => search['status'] === 'aprovadas' ? { status: 'aprovadas' } : {},
  loaderDeps: ({ search }) => ({ status: statusOf(search) }),
  head: () => adminHead('Avaliações de produtos', 'Moderação das avaliações enviadas nas páginas de produto.'),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(adminReviewsQuery(deps.status)),
  component: Page,
});

function Page() { return <AdminReviews status={statusOf(Route.useSearch())} />; }
