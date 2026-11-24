import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/admin/integracoes/facebook/callback')({
  staticData: { sitemap: false },
  server: { handlers: { GET: async ({ request }) => {
    const { chatbotCallbackResponse } = await import('@/lib/facebook-chatbot-http.server');
    return chatbotCallbackResponse(request, { appSecret: process.env['FACEBOOK_APP_SECRET'] ?? '', encryptionKey: process.env['FACEBOOK_TOKEN_ENCRYPTION_KEY'] ?? '' });
  } } },
});