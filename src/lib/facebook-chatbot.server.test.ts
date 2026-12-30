import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { CHATBOT_DEFAULTS, type ChatbotWebhook } from './facebook-chatbot';
import { encryptPageToken } from './facebook-chatbot-crypto.server';
import { completeFacebookOAuth, handleChatbotWebhook, processChatbotEvents, safeMetaError } from './facebook-chatbot.server';

type Row = Record<string, unknown>;
function fakeDatabase(tables: Record<string, Row[]>) {
  let nextId = 0;
  const client = { from: (name: string) => {
    let operation = 'select', values: Row | undefined, single = false;
    const filters: Array<(row: Row) => boolean> = [];
    const rows = tables[name] ?? (tables[name] = []);
    const query = {
      select: () => query,
      insert: (row: Row) => { operation = 'insert'; values = row; return query; },
      update: (row: Row) => { operation = 'update'; values = row; return query; },
      eq: (key: string, value: unknown) => { filters.push(row => row[key] === value); return query; },
      in: (key: string, values: unknown[]) => { filters.push(row => values.includes(row[key])); return query; },
      is: (key: string, value: unknown) => { filters.push(row => row[key] === value); return query; },
      lte: (key: string, value: string) => { filters.push(row => String(row[key]) <= value); return query; },
      gt: (key: string, value: string) => { filters.push(row => String(row[key]) > value); return query; },
      single: () => { single = true; return query; },
      maybeSingle: () => { single = true; return query; },
      then: (resolve: (result: unknown) => void) => {
        let result = rows.filter(row => filters.every(filter => filter(row)));
        if (operation === 'insert' && values) {
          if (values['event_id'] && rows.some(row => row['event_id'] === values?.['event_id'])) return Promise.resolve(resolve({ data: null, error: { code: '23505' } }));
          const inserted = { id: String(++nextId), status: 'aguardando_confirmacao', confirmed_at: null, ...values };
          rows.push(inserted); result = [inserted];
        }
        if (operation === 'update') for (const row of result) Object.assign(row, values);
        return Promise.resolve(resolve({ data: single ? result[0] ?? null : result, error: null }));
      },
    };
    return query;
  } };
  return client as unknown as SupabaseClient<Database>;
}
const credentials = { appSecret: 'test-app-only', encryptionKey: 'test-encryption-only' };
async function fixture(enabled = true, active = true) {
  const tables: Record<string, Row[]> = {
    facebook_connected_pages: [{ page_id: '123', ativo: active, responses_enabled: enabled, page_access_token: await encryptPageToken('test-page-only', '123', credentials.encryptionKey) }],
    chatbot_page_config: [{ page_id: '123', ...CHATBOT_DEFAULTS }], chatbot_leads: [], facebook_chatbot_events: [], chatbot_received_messages: [],
  };
  return { tables, db: fakeDatabase(tables) };
}
const comment = (): ChatbotWebhook => ({ object: 'page', entry: [{ id: '123', changes: [{ field: 'feed', value: { item: 'comment', verb: 'add', comment_id: '123_c1', message: 'Quero o link!', from: { id: 'feed_actor_not_psid', name: 'Pessoa de teste' }, created_time: Math.floor(Date.now() / 1000) } }] }] });
const message = (text: string, mid: string): ChatbotWebhook => ({ object: 'page', entry: [{ id: '123', messaging: [{ sender: { id: '999' }, recipient: { id: '123' }, timestamp: Date.now() + 100, message: { mid, text } }] }] });

describe('Facebook chatbot processing without real sends', () => {
  it('creates a pending lead then confirms only that Page/PSID, then refuses later', async () => {
    const { tables, db } = await fixture();
    const graph = vi.fn().mockResolvedValue({ recipient_id: '999', message_id: 'fake' });
    await processChatbotEvents(db, comment(), credentials, graph);
    expect(tables['chatbot_leads']?.[0]?.['status']).toBe('aguardando_confirmacao');
    expect(tables['chatbot_leads']?.[0]?.['psid']).toBe('999');
    await processChatbotEvents(db, message('SIM', 'm1'), credentials, graph);
    expect(tables['chatbot_leads']?.[0]?.['status']).toBe('confirmado');
    expect(tables['chatbot_leads']?.[0]?.['confirmed_at']).toBeTruthy();
    expect(tables['chatbot_leads']?.[0]?.['consent_prompt']).toBe(CHATBOT_DEFAULTS.mensagem_privada);
    await processChatbotEvents(db, message('PARAR', 'm2'), credentials, graph);
    expect(tables['chatbot_leads']?.[0]?.['status']).toBe('recusado');
    expect(graph).toHaveBeenCalledTimes(2);
  });
  it('never sends twice for a repeated webhook comment or message', async () => {
    const { db, tables } = await fixture();
    const graph = vi.fn().mockResolvedValue({ recipient_id: '999' });
    const event = comment();
    await processChatbotEvents(db, event, credentials, graph);
    await processChatbotEvents(db, event, credentials, graph);
    const confirmation = message('ok', 'm1');
    await processChatbotEvents(db, confirmation, credentials, graph);
    await processChatbotEvents(db, confirmation, credentials, graph);
    expect(graph).toHaveBeenCalledTimes(2);
    expect(tables['chatbot_leads']).toHaveLength(1);
    expect(tables['chatbot_received_messages']).toHaveLength(1);
  });
  it('records other messages without a reply or status change', async () => {
    const { db, tables } = await fixture();
    const graph = vi.fn().mockResolvedValue({ recipient_id: '999' });
    await processChatbotEvents(db, comment(), credentials, graph);
    await processChatbotEvents(db, message('Qual loja?', 'm1'), credentials, graph);
    expect(graph).toHaveBeenCalledTimes(1);
    expect(tables['chatbot_leads']?.[0]?.['status']).toBe('aguardando_confirmacao');
    expect(tables['chatbot_received_messages']?.[0]?.['text']).toBe('Qual loja?');
  });
  it.each([[false, true], [true, false]])('blocks sends when responses %s or page active %s is false', async (enabled, active) => {
    const { db, tables } = await fixture(enabled, active);
    const graph = vi.fn();
    await processChatbotEvents(db, comment(), credentials, graph);
    expect(graph).not.toHaveBeenCalled();
    expect(tables['chatbot_leads']).toHaveLength(0);
  });
  it('never substitutes the feed user ID for a missing PSID', async () => {
    const { db, tables } = await fixture();
    await processChatbotEvents(db, comment(), credentials, vi.fn().mockResolvedValue({ message_id: 'fake' }));
    expect(tables['chatbot_leads']?.[0]?.['psid']).toBeUndefined();
    expect(tables['chatbot_leads']?.[0]?.['error_message']).toContain('PSID');
  });
  it('records an uncertain send failure without replaying it on a duplicate event', async () => {
    const { db, tables } = await fixture();
    const graph = vi.fn().mockRejectedValue(new Error('Meta: permission denied'));
    const event = comment();
    await processChatbotEvents(db, event, credentials, graph);
    await processChatbotEvents(db, event, credentials, graph);
    expect(graph).toHaveBeenCalledTimes(1);
    expect(tables['chatbot_leads']?.[0]?.['error_message']).toBe('Meta: permission denied');
  });
  it('does not attribute a confirmation from another PSID', async () => {
    const { db, tables } = await fixture();
    const graph = vi.fn().mockResolvedValue({ recipient_id: '999' });
    await processChatbotEvents(db, comment(), credentials, graph);
    const event = message('sim', 'm1');
    const sender = event.entry[0]?.messaging?.[0]?.sender;
    if (!sender) throw new Error('Missing fixture sender');
    sender.id = '888';
    await processChatbotEvents(db, event, credentials, graph);
    expect(tables['chatbot_leads']?.[0]?.['status']).toBe('aguardando_confirmacao');
    expect(graph).toHaveBeenCalledTimes(1);
  });
  it('honors refusal even after automatic responses are blocked', async () => {
    const { db, tables } = await fixture();
    const graph = vi.fn().mockResolvedValue({ recipient_id: '999' });
    await processChatbotEvents(db, comment(), credentials, graph);
    const page = tables['facebook_connected_pages']?.[0];
    if (!page) throw new Error('Missing fixture page');
    page['responses_enabled'] = false;
    await processChatbotEvents(db, message('parar', 'm1'), credentials, graph);
    expect(tables['chatbot_leads']?.[0]?.['status']).toBe('recusado');
    expect(graph).toHaveBeenCalledTimes(1);
  });
});
describe('Facebook webhook and OAuth gates', () => {
  it('verifies only an exact token and subscribe mode and returns challenge', async () => {
    const keys = { ...credentials, verifyToken: 'test-verification-only' };
    const good = await handleChatbotWebhook(new Request('https://example.test/?hub.mode=subscribe&hub.verify_token=test-verification-only&hub.challenge=12345'), keys);
    expect(await good.text()).toBe('12345');
    const bad = await handleChatbotWebhook(new Request('https://example.test/?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345'), keys);
    expect(bad.status).toBe(403);
  });
  it('rejects unsigned POST events before database access', async () => {
    const response = await handleChatbotWebhook(new Request('https://example.test/', { method: 'POST', body: JSON.stringify(comment()) }), { ...credentials, verifyToken: 'test-verification-only' });
    expect(response.status).toBe(403);
  });
  it('rejects OAuth without matching browser-bound state before exchanging code', async () => {
    const { db } = await fixture();
    const request = new Request('https://example.test/?code=test&state=test', { headers: { cookie: 'cec_fb_oauth=unrelated' } });
    await expect(completeFacebookOAuth(db, request, credentials)).rejects.toThrow('expirada');
  });
  it('redacts known credentials from errors while preserving the provider reason', () => {
    expect(safeMetaError(new Error('Permission denied, test-page-only'), ['test-page-only'])).toBe('Permission denied, [credencial protegida]');
  });
});