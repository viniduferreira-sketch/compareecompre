import { completeFacebookOAuth, handleChatbotWebhook } from './facebook-chatbot.server';
type Credentials = { appSecret: string; encryptionKey: string };
export async function chatbotCallbackResponse(request: Request, credentials: Credentials) {
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'Set-Cookie': 'cec_fb_oauth=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' };
  if (!credentials.appSecret || !credentials.encryptionKey) return new Response('Configuração do Facebook pendente.', { status: 503, headers });
  try {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    await completeFacebookOAuth(supabaseAdmin, request, credentials);
    return new Response(null, { status: 303, headers: { ...headers, Location: '/admin/marketing?chatbot=conectado' } });
  } catch {
    return new Response(null, { status: 303, headers: { ...headers, Location: '/admin/marketing?chatbot=erro' } });
  }
}
export async function chatbotWebhookResponse(request: Request, credentials: Credentials & { verifyToken: string }) {
  if (!credentials.appSecret || !credentials.encryptionKey || !credentials.verifyToken) return new Response('Configuração pendente.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return handleChatbotWebhook(request, credentials);
}