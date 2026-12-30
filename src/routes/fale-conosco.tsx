import { createFileRoute, redirect } from '@tanstack/react-router';

// Common address for the contact page: answers a permanent redirect to the real one.
export const Route = createFileRoute('/fale-conosco')({
  staticData: { sitemap: false },
  beforeLoad: () => { throw redirect({ to: '/contato', statusCode: 301 }); },
});
