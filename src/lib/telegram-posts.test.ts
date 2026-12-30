import { describe, expect, it } from 'vitest';
import { buildCaption, checkSend, historyFacts, postLink, shortName, storeDiscountExcluded, visibleLength, allowedSentence, CAPTION_LIMIT, withTelegramCategory, TELEGRAM_SOURCES, type TelegramRules } from './telegram-posts';

const rules: TelegramRules = { max_per_day: 10, min_interval_minutes: 30, window_start_hour: 8, window_end_hour: 22, max_per_store: 2, max_per_department: 3, repeat_days: 7, repeat_min_drop_percent: 10, cancel_on_price_change: true, blocked_stores: [] };
// 15:00 UTC = 12:00 in São Paulo.
const noon = new Date('2026-11-18T15:00:00Z');
const post = { source: 'quedas' as const, object_id: 'p1', store: 'KaBuM', department: 'Eletrônicos', price: 100 };
const ok = { available: true, price: 100 };
const sentAt = (minutesAgo: number, extra: Partial<{ object_id: string; store: string; department: string; sent_price: number }> = {}) =>
  ({ object_id: 'other', store: 'Loja X', department: 'Casa', sent_price: 50, ...extra, sent_at: new Date(noon.getTime() - minutesAgo * 60_000).toISOString() });

describe('Telegram category tags for new drafts', () => {
  it.each([
    ['Eletrônicos', '#Eletronicos'], ['Moda', '#Moda'], ['Casa', '#Casa'], ['Celulares', '#Celulares'],
    ['Games', '#Games'], ['Beleza e Saúde', '#BelezaSaude'], ['Esportes', '#Esportes'],
    ['Brinquedos', '#Brinquedos'], ['Automotivo', '#Automotivo'],
    ['Ferramentas e Construção', '#FerramentasConstrucao'], ['Livros e Papelaria', '#LivrosPapelaria'],
    ['Alimentos e Bebidas', '#AlimentosBebidas'], ['Beleza', '#BelezaSaude'],
  ])('maps the registered department %s to %s', (category, tag) => {
    expect(withTelegramCategory('', category)).toBe(`${tag}\n\n`);
  });
  it('leaves missing and unmapped categories untouched, including old saved captions', () => {
    for (const category of [undefined, null, '', 'Blog', 'Desconhecida']) {
      expect(withTelegramCategory('existing caption', category)).toBe('existing caption');
    }
  });
  it.each(TELEGRAM_SOURCES)('prefixes %s without changing the generated content', source => {
    const caption = source === 'blog'
      ? buildCaption({ source, title: 'Artigo', summary: 'Resumo' })
      : buildCaption({ source, title: 'Produto', store: 'Loja', price: 100, previousPrice: 200, percent: 50, seenAt: noon });
    expect(withTelegramCategory(caption, 'Casa')).toBe(`#Casa\n\n${caption}`);
  });
});

describe('Telegram captions and links', () => {
  it('product link carries the four UTM fields with the post id', () => {
    const url = new URL(postLink('/produto/abc', 'quedas', 'post-1'));
    expect([url.pathname, url.searchParams.get('utm_source'), url.searchParams.get('utm_medium'), url.searchParams.get('utm_campaign'), url.searchParams.get('utm_content')]).toEqual(['/produto/abc', 'telegram', 'social', 'quedas', 'post-1']);
  });
  it('price-drop caption follows the HTML template, without URL in the text', () => {
    const text = buildCaption({ source: 'quedas', title: 'Fone X <Pro> - ABC12345', store: 'KaBuM', previousPrice: 200, price: 150, percent: 25, seenAt: noon, bullets: ['Bateria de 30 horas'] });
    expect(text).toBe('📉 <b>Fone X &lt;Pro&gt; — −25%</b>\nDe <s>R$ 200,00</s> por <b>R$ 150,00</b> (queda no nosso histórico de preços)\n\n✨ Bateria de 30 horas\n\n🏬 KaBuM · conferido às 12:00. O preço pode mudar.\n<i>Link de afiliado: podemos receber comissão, sem custo para você.</i>');
    expect(text).not.toMatch(/https?:/);
  });
  it('store discount says "caiu" only when the "de" price is in our 90-day history', () => {
    const base = { source: 'desconto_loja' as const, title: 'Tênis Y', store: 'Nike', previousPrice: 500, price: 300, percent: 40, seenAt: noon };
    expect(buildCaption({ ...base, previousInHistory: false })).toContain('(desconto informado pela loja)');
    expect(buildCaption({ ...base, previousInHistory: false })).not.toMatch(/caiu/i);
    expect(buildCaption({ ...base, previousInHistory: true })).toContain('Caiu de <s>R$ 500,00</s>');
  });
  it('Mercado Livre headline shows how much cheaper in reais', () => {
    expect(buildCaption({ source: 'mercadolivre', title: 'Climatizador Z', store: 'Polishop', mainStore: 'Polishop', previousPrice: 777.6, price: 258, percent: 66.8, seller: 'FRIOPEÇAS', seenAt: noon })).toMatch(/^💰 <b>Climatizador Z — R\$ 519,60 mais barato<\/b>/);
  });
  it('coupon goes in <code> and false-urgency or all-caps bullets are dropped', () => {
    const text = buildCaption({ source: 'quedas', title: 'Fone X', store: 'KaBuM', previousPrice: 200, price: 150, percent: 25, seenAt: noon, coupon: 'OFF10', bullets: ['Últimas unidades!', 'CANCELAMENTO DE RUÍDO ATIVO', 'Conexão Bluetooth 5.3'] });
    expect(text).toContain('🎟️ Cupom: <code>OFF10</code>');
    expect(text).toContain('✨ Conexão Bluetooth 5.3');
    expect(text).not.toMatch(/Últimas|CANCELAMENTO/);
    expect(allowedSentence('O melhor do Brasil')).toBe(false);
  });
  it('visible caption never exceeds 900 characters', () => {
    const text = buildCaption({ source: 'quedas', title: 'A'.repeat(2000), store: 'KaBuM', previousPrice: 200, price: 150, percent: 25, seenAt: noon, bullets: ['b'.repeat(140), 'c'.repeat(140), 'd'.repeat(140)], weakness: 'e'.repeat(140) });
    expect(visibleLength(text)).toBeLessThanOrEqual(CAPTION_LIMIT);
  });
  it('short name cuts at the first separator, drops SKU codes and keeps at most 70 characters', () => {
    expect(shortName('Carregador USB-C de 20W Apple Branco Original - MUVU3BZ/A')).toBe('Carregador USB-C de 20W Apple Branco Original');
    expect(shortName('Microfone Razer Seiren V3, Chroma RGB, USB')).toBe('Microfone Razer Seiren V3');
    expect(shortName('Memória Kingston KF552C40BBA-8 Fury | Preto')).toBe('Memória Kingston Fury');
    expect(shortName('TÊNIS NIKE AIR MAX MASCULINO')).toBe('Tênis Nike AIR MAX Masculino');
    expect(shortName('x'.repeat(30) + ' ' + 'y'.repeat(30) + ' ' + 'z'.repeat(30)).length).toBeLessThanOrEqual(70);
  });
  it('store discount skips children, digital licences, gift cards and subscriptions', () => {
    expect(storeDiscountExcluded({ title: 'Camiseta Nike Infantil' })).toBe(true);
    expect(storeDiscountExcluded({ title: 'Kaspersky Antivírus Premium 1 Ano, Digital para Download' })).toBe(true);
    expect(storeDiscountExcluded({ title: 'Gift Card Steam R$ 100' })).toBe(true);
    expect(storeDiscountExcluded({ title: 'Assinatura Game Pass 3 meses' })).toBe(true);
    expect(storeDiscountExcluded({ title: 'Tênis Nike Pegasus 41 Masculino' })).toBe(false);
  });
  it('"menor preço dos últimos N dias" only when history covers at least 3 days and 7 days of span', () => {
    const h = [{ date: '2026-10-20T12:00:00Z', price: 120 }, { date: '2026-11-01T12:00:00Z', price: 110 }, { date: '2026-11-10T12:00:00Z', price: 105 }];
    expect(historyFacts(h, noon, 100).lowestDays).toBe(29);
    expect(historyFacts(h, noon, 106).lowestDays).toBeNull();
    expect(historyFacts(h.slice(0, 2), noon, 100).lowestDays).toBeNull();
    expect(historyFacts(h, noon, 100, 110).previousSeen).toBe(true);
    expect(historyFacts(h, noon, 100, 199).previousSeen).toBe(false);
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
  it('waits after one store-discount post of the same brand in the day', () => {
    const p = { ...post, source: 'desconto_loja' as const, brand: 'Nike', store: 'Nike', department: 'Moda' };
    expect(checkSend({ post: p, rules, now: noon, sent: [{ ...sentAt(60, { object_id: 'x' }), source: 'desconto_loja', brand: 'NIKE' }], current: ok })).toMatchObject({ action: 'wait' });
    expect(checkSend({ post: p, rules, now: noon, sent: [{ ...sentAt(60, { object_id: 'x' }), source: 'quedas', brand: 'Nike' }], current: ok })).toEqual({ ok: true });
  });
  it('cancels posts from blocked stores', () => expect(checkSend({ post, rules: { ...rules, blocked_stores: ['kabum'] }, now: noon, sent: [], current: ok })).toMatchObject({ action: 'cancel' }));
});
