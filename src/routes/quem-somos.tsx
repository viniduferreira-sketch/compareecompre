import { createFileRoute, redirect } from '@tanstack/react-router';

// Common address for the About page: answers a permanent redirect to the real one.
export const Route = createFileRoute('/quem-somos')({
  staticData: { sitemap: false },
  beforeLoad: () => { throw redirect({ to: '/sobre-nos', statusCode: 301 }); },
});
