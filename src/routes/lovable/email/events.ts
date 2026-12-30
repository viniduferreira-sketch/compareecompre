import { createEmailWebhookHandler } from '@lovable.dev/email-js'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute("/lovable/email/events")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: ({ request }) => {
        const apiKey = process.env['LOVABLE_API_KEY']
        if (!apiKey) {
          console.error('Missing required environment variables')
          return Response.json({ error: 'Server configuration error' }, { status: 500 })
        }
        const handler = createEmailWebhookHandler({
          apiKey,
          on: {
            // Each outcome cancels the address's active price alerts (idempotent, so redeliveries are safe).
            // Throw on failure so the delivery is retried.
            'email.bounced': async (event) => {
              const { cancelAlertsForEmail } = await import('@/lib/price-alert-check.server')
              await cancelAlertsForEmail(event.data.recipient)
            },
            'email.complaint': async (event) => {
              const { cancelAlertsForEmail } = await import('@/lib/price-alert-check.server')
              await cancelAlertsForEmail(event.data.recipient)
            },
            'email.unsubscribed': async (event) => {
              const { cancelAlertsForEmail } = await import('@/lib/price-alert-check.server')
              await cancelAlertsForEmail(event.data.recipient)
            },
          },
        })
        return handler(request)
      },
    },
  },
})
