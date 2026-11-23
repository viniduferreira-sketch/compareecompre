import { createOpenAI } from '@ai-sdk/openai';
import { generateText, NoObjectGeneratedError, Output } from 'ai';
import { z } from 'zod';

const GATEWAY_URL = 'https://ai.gateway.lovable.dev/v1';
const MODEL = 'openai/gpt-6.1-sol';
const schema = z.object({ benefits: z.array(z.string()), weakness: z.string().nullable() });
export type SuggestedBullets = { benefits: string[]; weakness: string | null };

const INSTRUCTIONS = `Você escreve destaques curtos para um post de ofertas no Telegram de um site brasileiro de comparação de preços.
Use SOMENTE os fatos presentes nos dados do produto (título, atributos, ficha técnica, descrição da loja). Nunca invente números, recursos, garantias ou comparações.
benefits: 2 ou 3 benefícios reais e concretos para quem compra, cada um com no máximo 90 caracteres, em português do Brasil, frase simples sem ponto final.
Não repita o nome do produto nem o preço. Sem emojis. Sem urgência ("últimas unidades", "só hoje", "corra"), sem superlativos ("o melhor do Brasil", "imperdível") e sem texto em maiúsculas.
weakness: um ponto fraco real SÓ se os dados mostrarem claramente (ex.: atributo "Wi-Fi: Não", voltagem única 220V, sem garantia nacional informada como importado); caso contrário null.
Se os dados forem pobres demais para 2 benefícios reais, devolva menos itens (ou nenhum).`;

let lastAiError = '';
export const lastTelegramAiError = () => lastAiError;

/** "Sugerido por IA" bullets; null when the AI call fails (the post then goes without bullets). */
export async function suggestBullets(product: { title: string; brand?: string | null; attributes: Array<{ name: string; value: string }>; description?: string | null }): Promise<SuggestedBullets | null> {
  const apiKey = process.env['LOVABLE_API_KEY'];
  if (!apiKey) { lastAiError = 'LOVABLE_API_KEY ausente'; return null; }
  const facts = [
    `Título: ${product.title}`,
    product.brand ? `Marca: ${product.brand}` : '',
    product.attributes.length ? `Atributos:\n${product.attributes.slice(0, 40).map(a => `- ${a.name}: ${a.value}`).join('\n')}` : '',
    product.description ? `Descrição da loja:\n${product.description.replace(/\s+/g, ' ').slice(0, 1500)}` : '',
  ].filter(Boolean).join('\n\n');
  const provider = createOpenAI({ baseURL: GATEWAY_URL, apiKey, headers: { 'Lovable-API-Key': apiKey, 'X-Lovable-AIG-SDK': 'vercel-ai-sdk' } });
  try {
    const result = await generateText({
      model: provider.responses(MODEL),
      instructions: INSTRUCTIONS,
      prompt: facts,
      output: Output.object({ schema }),
      maxRetries: 1,
      providerOptions: { openai: { store: false, forceReasoning: true, reasoningEffort: 'low', reasoningSummary: 'auto', include: ['reasoning.encrypted_content'] } },
    });
    const output = result.output;
    return { benefits: output.benefits.slice(0, 3), weakness: output.weakness?.trim() || null };
  } catch (error) {
    if (NoObjectGeneratedError.isInstance(error) && error.text) {
      try { const parsed = schema.parse(JSON.parse(error.text)); return { benefits: parsed.benefits.slice(0, 3), weakness: parsed.weakness }; } catch { /* fall through */ }
    }
    console.error('[telegram-ai] destaques falharam', error);
    lastAiError = 'A IA não respondeu a tempo; tentaremos de novo na próxima geração.';
    return null;
  }
}
