import { z } from 'zod';

export const CHATBOT_APP_ID = '1136044882469365';
export const CHATBOT_REDIRECT_URI = 'https://compareecompre.com/admin/integracoes/facebook/callback';
export const CHATBOT_GRAPH_VERSION = 'v27.0';
export const CHATBOT_SCOPES = ['pages_show_list', 'pages_manage_metadata', 'pages_messaging', 'pages_read_engagement'];
export const CHATBOT_DEFAULTS = {
  palavras_gatilho: ['quero', 'link', 'preço', 'quanto custa', 'onde compro', 'manda o link', 'cupom', 'desconto', 'interesse'],
  mensagem_privada: 'Oi! Vi seu comentário 😊 Aqui no Compare e Compre a gente avisa de promoções parecidas direto aqui no Messenger. Posso te mandar? Responde SIM pra confirmar, ou PARAR se não quiser 🙂',
  mensagem_confirmacao: 'Perfeito! ✅ A partir de agora você recebe ofertas assim por aqui. Pra sair é só mandar PARAR a qualquer momento.',
  palavras_confirmacao: ['sim', 'confirmo', 'quero', 'pode', 'ok'],
  palavras_recusa: ['não', 'para', 'parar', 'sair', 'cancelar'],
};
const tags = z.array(z.string().trim().min(1).max(80)).min(1).max(50);
export const chatbotConfigSchema = z.object({
  page_id: z.string().regex(/^\d{1,40}$/),
  palavras_gatilho: tags,
  mensagem_privada: z.string().trim().min(1).max(2000),
  mensagem_confirmacao: z.string().trim().min(1).max(2000),
  palavras_confirmacao: tags,
  palavras_recusa: tags,
});
export type ChatbotConfig = z.infer<typeof chatbotConfigSchema>;
export const leadStatusSchema = z.enum(['aguardando_confirmacao', 'confirmado', 'recusado']);
export const LEAD_LABELS = { aguardando_confirmacao: 'Aguardando', confirmado: 'Confirmado', recusado: 'Recusado' };
export function normalizeChatbotText(text: string) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
export function matchesKeywords(text: string, words: readonly string[]) {
  const normalized = ` ${normalizeChatbotText(text)} `;
  return words.some(word => {
    const value = normalizeChatbotText(word);
    return value.length > 0 && normalized.includes(` ${value} `);
  });
}
export function consentDecision(text: string, config: Pick<ChatbotConfig, 'palavras_confirmacao' | 'palavras_recusa'>) {
  if (matchesKeywords(text, config.palavras_recusa)) return 'recusado' as const;
  if (matchesKeywords(text, config.palavras_confirmacao)) return 'confirmado' as const;
  return null;
}
export function privateReplyPayload(commentId: string, text: string) {
  return { recipient: { comment_id: commentId }, message: { text } };
}
export function maySendPrivateReply(createdAt: number, now = Date.now()) {
  return createdAt <= now + 60000 && now - createdAt <= 7 * 86400000;
}
export const chatbotWebhookSchema = z.object({
  object: z.string().max(40),
  entry: z.array(z.object({
    id: z.string().regex(/^\d{1,40}$/), time: z.number().optional(),
    changes: z.array(z.object({ field: z.string().max(80), value: z.object({
      item: z.string().optional(), verb: z.string().optional(), comment_id: z.string().max(120).optional(),
      message: z.string().max(64000).optional(), created_time: z.number().optional(),
      from: z.object({ id: z.string().max(120), name: z.string().max(500).optional() }).optional(),
    }).passthrough() })).max(1000).optional(),
    messaging: z.array(z.object({
      sender: z.object({ id: z.string().max(120) }), recipient: z.object({ id: z.string().max(120) }),
      timestamp: z.number(), message: z.object({ mid: z.string().max(200), text: z.string().max(64000).optional(), is_echo: z.boolean().optional() }).passthrough().optional(),
    })).max(1000).optional(),
  })).max(1000),
});
export type ChatbotWebhook = z.infer<typeof chatbotWebhookSchema>;