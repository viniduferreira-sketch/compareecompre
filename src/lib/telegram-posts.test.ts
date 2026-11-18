import { describe, expect, it } from 'vitest';
import { buildCaption, checkSend, postLink, CAPTION_LIMIT, type TelegramRules } from './telegram-posts';

const rules: TelegramRules = { max_per_day: 10, min_interval_minutes: 30, window_start_hour: 8, window_end_hour: 22, max_per_store: 2, max_per_department: 3, repeat_days: 7, repeat_min_drop_percent: 10, cancel_on_price_change: true, blocked_stores: [] };
// 15:00 UTC = 12:00 in São Paulo.
const noon = new Date('2026-11-18T15:00:00Z');
const post = { source: 'quedas' as const, object_id: 'p1', store: 'KaBuM', department: 'Eletrônicos', price: 100 };
const ok = { available: true, price: 100 };
const sentAt = (minutesAgo: number, extra: Partial<{ object_id: string; store: string; department: string; sent_price: number }> = {}) =>
  ({ object_id: 'other', store: 'Loja X', department: 'Casa', sent_price: 50, ...extra, sent_at: new Date(noon.getTime() - minutesAgo * 60_000).toISOString() });

describe('Telegram captions and links', () => {
  it('product link carries the four UTM fields with the post id', () => {
    const url = new URL(postLink('/produto/abc', 'quedas', 'post-1'));
    expect([url.pathname, url.searchParams.get('utm_source'), url.searchParams.get('utm_medium'), url.searchParams.get('utm_campaign'), url.searchParams.get('utm_content')]).toEqual(['/produto/abc', 'telegram', 'social', 'quedas', 'post-1']);
  });
  it('price-drop caption follows the fixed template', () => {
    const text = buildCaption({ source: 'quedas', title: 'Fone X', store: 'KaBuM', previousPrice: 200, price: 150, percent: 25, seenAt: noon, link: 'https://compareecompre.com/produto/1' });
    expect(text).toBe('Queda de preço: Fone X\nDe R$ 200,00 por R$ 150,00 (−25% pelo nosso histórico de 7 dias)\nLoja: KaBuM\nPreço visto às 12:00 de 18/11, pode mudar.\nhttps://compareecompre.com/produto/1\nLink de afiliado: podemos receber comissão, sem custo para você.');
  });
  it('caption never exceeds 900 characters', () => {
    const text = buildCaption({ source: 'quedas', title: 'A'.repeat(2000), store: 'KaBuM', previousPrice: 200, price: 150, percent: 25, seenAt: noon, link: 'https://compareecompre.com/produto/1' });
    expect(text.length).toBeLessThanOrEqual(CAPTION_LIMIT);
  });
});

describe('Telegram send rules', () => {
  it('cancels when the current price went up', () => expect(checkSend({ post, rules, now: noon, sent: [], current: { available: true, price: 101 } })).toMatchObject({ ok: false, action: 'cancel' }));
  it('cancels when the product left stock', () => expect(checkSend({ post, rules, now: noon, sent: [], current: { available: false, price: null } })).toMatchObject({ ok: false, action: 'cancel' }));
  it('cancels a repeat within 7 days unless at least 10% cheaper', () => {
    expect(checkSend({ post, rules, now: noon, sent: [sentAt(3 * 1440, { object_id: 'p1', sent_price: 105 })], current: ok })).toMatchObject({ ok: false, action: 'cancel' });
    expect(checkSend({ post, rules, now: noon, sent: [sentAt(3 * 1440, { object_id: 'p1', sent_price: 112 })], current: ok })).toEqual({ ok: true });
  });
  it('allows the same product again after 7 days', () => expect(checkSend({ post, rules, now: noon, sent: [sentAt(8 * 1440, { object_id: 'p1', sent_price: 100 })], current: ok })).toEqual({ ok: true }));
  it('waits outside 8h-22h São Paulo', () => {
    expect(checkSend({ post, rules, now: new Date('2026-11-18T10:59:00Z'), sent: [], current: ok })).toMatchObject({ action: 'wait' });
    expect(checkSend({ post, rules, now: new Date('2026-11-19T01:00:00Z'), sent: [], current: ok })).toMatchObject({ action: 'wait' });
  });
  it('waits after 10 posts in the day', () => expect(checkSend({ post, rules, now: noon, sent: Array.from({ length: 10 }, (_, i) => sentAt(60 + i, { store: `S${i}`, department: `D${i}` })), current: ok })).toMatchObject({ action: 'wait' }));
  it('waits less than 30 minutes after the last post', () => {
    expect(checkSend({ post, rules, now: noon, sent: [sentAt(29)], current: ok })).toMatchObject({ action: 'wait' });
    expect(checkSend({ post, rules, now: noon, sent: [sentAt(31)], current: ok })).toEqual({ ok: true });
  });
  it('waits after 2 posts of the same store or 3 of the same department in the day', () => {
    expect(checkSend({ post, rules, now: noon, sent: [sentAt(60, { store: 'KaBuM' }), sentAt(120, { store: 'Kabum BR' })], current: ok })).toMatchObject({ action: 'wait' });
    expect(checkSend({ post, rules, now: noon, sent: [60, 120, 180].map(m => sentAt(m, { store: `S${m}`, department: 'Eletrônicos' })), current: ok })).toMatchObject({ action: 'wait' });
  });
  it('cancels posts from blocked stores', () => expect(checkSend({ post, rules: { ...rules, blocked_stores: ['kabum'] }, now: noon, sent: [], current: ok })).toMatchObject({ action: 'cancel' }));
});
