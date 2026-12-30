import { createFileRoute } from '@tanstack/react-router';
// Requested URL alias. The signed public handler is also available under /api/public/.
export const Route = createFileRoute('/api/webhooks/facebook')({
  staticData: { sitemap: false },
  server: { handlers: {
    GET: async ({ request }) => {
      const { chatbotWebhookResponse } = await import('@/lib/facebook-chatbot-http.server');
      return chatbotWebhookResponse(request, { appSecret: process.env['FACEBOOK_APP_SECRET'] ?? '', encryptionKey: process.env['FACEBOOK_TOKEN_ENCRYPTION_KEY'] ?? '', verifyToken: process.env['FACEBOOK_WEBHOOK_VERIFY_TOKEN'] ?? '' });
    },
    POST: async ({ request }) => {
      const { chatbotWebhookResponse } = await import('@/lib/facebook-chatbot-http.server');
      return chatbotWebhookResponse(request, { appSecret: process.env['FACEBOOK_APP_SECRET'] ?? '', encryptionKey: process.env['FACEBOOK_TOKEN_ENCRYPTION_KEY'] ?? '', verifyToken: process.env['FACEBOOK_WEBHOOK_VERIFY_TOKEN'] ?? '' });
    },
  } },
});