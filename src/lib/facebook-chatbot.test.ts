import { describe, expect, it } from 'vitest';
import { CHATBOT_DEFAULTS, CHATBOT_SCOPES, chatbotConfigSchema, consentDecision, matchesKeywords, maySendPrivateReply, privateReplyPayload } from './facebook-chatbot';
import { decryptPageToken, encryptPageToken, verifyFacebookSignature } from './facebook-chatbot-crypto.server';

describe('Facebook chatbot consent rules', () => {
  it('requests exactly the four Facebook permissions, not Instagram', () => {
    expect(CHATBOT_SCOPES).toEqual(['pages_show_list', 'pages_manage_metadata', 'pages_messaging', 'pages_read_engagement']);
  });
  it.each(['quero', 'link', 'preço', 'quanto custa', 'onde compro', 'manda o link', 'cupom', 'desconto', 'interesse'])('matches default trigger %s', word => {
    expect(matchesKeywords(`Olá, ${word.toUpperCase()}!`, CHATBOT_DEFAULTS.palavras_gatilho)).toBe(true);
  });
  it('matches accents and whole phrases, not pieces of words', () => {
    expect(matchesKeywords('qual o PRECO?', ['preço'])).toBe(true);
    expect(matchesKeywords('querosene', ['quero'])).toBe(false);
    expect(matchesKeywords('simples', ['sim'])).toBe(false);
    expect(matchesKeywords('quanto está custando?', ['quanto custa'])).toBe(false);
  });
  it.each(['sim', 'confirmo', 'quero', 'pode', 'ok'])('confirms only configured word %s', word => {
    expect(consentDecision(word, CHATBOT_DEFAULTS)).toBe('confirmado');
  });
  it.each(['não', 'para', 'parar', 'sair', 'cancelar'])('refuses configured word %s', word => {
    expect(consentDecision(word, CHATBOT_DEFAULTS)).toBe('recusado');
  });
  it('refusal overrides an affirmative in the same message', () => {
    expect(consentDecision('Não quero, pode parar', CHATBOT_DEFAULTS)).toBe('recusado');
  });
  it('does not confirm or respond to other text', () => {
    expect(consentDecision('Qual é a loja?', CHATBOT_DEFAULTS)).toBeNull();
  });
  it('requires nonempty text and nonempty keyword lists', () => {
    expect(chatbotConfigSchema.safeParse({ ...CHATBOT_DEFAULTS, page_id: '123', mensagem_privada: ' ' }).success).toBe(false);
    expect(chatbotConfigSchema.safeParse({ ...CHATBOT_DEFAULTS, page_id: '123', palavras_recusa: [] }).success).toBe(false);
  });
  it('addresses a comment through recipient.comment_id, never guessing its PSID', () => {
    expect(privateReplyPayload('123_456', 'Posso enviar?')).toEqual({ recipient: { comment_id: '123_456' }, message: { text: 'Posso enviar?' } });
  });
  it('does not send private replies outside the Meta seven-day window', () => {
    const now = Date.parse('2026-11-24T02:00:00Z');
    expect(maySendPrivateReply(now - 7 * 86400000, now)).toBe(true);
    expect(maySendPrivateReply(now - 7 * 86400000 - 1, now)).toBe(false);
  });
});

describe('Facebook token and webhook protection', () => {
  it('encrypts page tokens and binds ciphertext to that page', async () => {
    const secret = 'test-encryption-only', token = 'test-token-not-a-real-credential';
    const encrypted = await encryptPageToken(token, '123', secret);
    expect(encrypted).not.toContain(token);
    expect(await decryptPageToken(encrypted, '123', secret)).toBe(token);
    await expect(decryptPageToken(encrypted, '456', secret)).rejects.toThrow();
  });
  it('accepts only the correct HMAC signature over the unchanged body', async () => {
    const encoder = new TextEncoder(), secret = 'test-signing-only', body = '{"object":"page","entry":[]}';
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const result = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
    const signature = 'sha256=' + Array.from(new Uint8Array(result), b => b.toString(16).padStart(2, '0')).join('');
    expect(await verifyFacebookSignature(body, signature, secret)).toBe(true);
    expect(await verifyFacebookSignature(body + ' ', signature, secret)).toBe(false);
    expect(await verifyFacebookSignature(body, null, secret)).toBe(false);
  });
});