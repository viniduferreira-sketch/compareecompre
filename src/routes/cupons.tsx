import { createFileRoute, redirect } from '@tanstack/react-router';

// Keep only the old address, so bookmarks and search results reach Ofertas.
export const Route = createFileRoute('/cupons')({
  staticData: { sitemap: false },
  beforeLoad: () => { throw redirect({ to: '/ofertas', statusCode: 301 }); },
});
