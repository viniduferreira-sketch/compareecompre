/** Pure rules for the Telegram post queue (captions, links and send-time checks); no I/O here. */
export const TELEGRAM_CHANNEL = '@compareecompre_ofertas';
export const SITE_URL = 'https://compareecompre.com';
export const CAPTION_LIMIT = 900;
export const TELEGRAM_SOURCES = ['quedas', 'mercadolivre', 'blog'] as const;
export type TelegramSource = typeof TELEGRAM_SOURCES[number];
export const TELEGRAM_STATUSES = ['rascunho', 'aprovado', 'enviado', 'rejeitado', 'falhou', 'cancelado'] as const;
export type TelegramStatus = typeof TELEGRAM_STATUSES[number];
export const STATUS_LABEL: Record<TelegramStatus, string> = { rascunho: 'Rascunho', aprovado: 'Aprovado', enviado: 'Enviado', rejeitado: 'Rejeitado', falhou: 'Falhou', cancelado: 'Cancelado' };
export const SOURCE_LABEL: Record<TelegramSource, string> = { quedas: 'Queda de preço', mercadolivre: 'Mercado Livre', blog: 'Blog' };
export const AFFILIATE_NOTE = 'Link de afiliado: podemos receber comissão, sem custo para você.';

export type TelegramRules = {
  max_per_day: number; min_interval_minutes: number; window_start_hour: number; window_end_hour: number;
  max_per_store: number; max_per_department: number; repeat_days: number; repeat_min_drop_percent: number;
  cancel_on_price_change: boolean; blocked_stores: string[];
};

/** Wall-clock parts in America/Sao_Paulo. */
export function saoPauloParts(date: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(date).map(p => [p.type, p.value]));
  return { year: parts['year']!, month: parts['month']!, day: parts['day']!, hour: Number(parts['hour']), minute: parts['minute']!, dayKey: `${parts['year']}-${parts['month']}-${parts['day']}` };
}

export const money = (value: number) => value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const percentText = (value: number) => (Math.round(value * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const seenAt = (date: Date) => { const p = saoPauloParts(date); return `às ${String(p.hour).padStart(2, '0')}:${p.minute} de ${p.day}/${p.month}`; };

export function postLink(pagePath: string, source: TelegramSource, postId: string) {
  const url = new URL(pagePath, SITE_URL);
  url.searchParams.set('utm_source', 'telegram');
  url.searchParams.set('utm_medium', 'social');
  url.searchParams.set('utm_campaign', source);
  url.searchParams.set('utm_content', postId);
  return url.toString();
}

/** Fill a fixed template, shortening only the product/article name (then the summary) so the caption stays within the limit. */
function fit(build: (title: string, extra: string) => string, title: string, extra = '') {
  let t = title.trim().replace(/\s+/g, ' '), e = extra.trim().replace(/\s+/g, ' ');
  let text = build(t, e);
  while (text.length > CAPTION_LIMIT && e.length > 0) { e = e.length > 40 ? `${e.slice(0, e.length - 40).trimEnd()}…` : ''; text = build(t, e); }
  while (text.length > CAPTION_LIMIT && t.length > 20) { t = `${t.slice(0, t.length - 20).trimEnd()}…`; text = build(t, e); }
  return text.slice(0, CAPTION_LIMIT);
}

export type CaptionInput =
  | { source: 'quedas'; title: string; store: string; previousPrice: number; price: number; percent: number; seenAt: Date; link: string }
  | { source: 'mercadolivre'; title: string; store: string; mainPrice: number; price: number; percent: number; seller: string; seenAt: Date; link: string }
  | { source: 'blog'; title: string; summary: string; link: string };

export function buildCaption(input: CaptionInput): string {
  if (input.source === 'quedas') return fit(t => [
    `Queda de preço: ${t}`,
    `De R$ ${money(input.previousPrice)} por R$ ${money(input.price)} (−${percentText(input.percent)}% pelo nosso histórico de 7 dias)`,
    `Loja: ${input.store}`,
    `Preço visto ${seenAt(input.seenAt)}, pode mudar.`,
    input.link, AFFILIATE_NOTE,
  ].join('\n'), input.title);
  if (input.source === 'mercadolivre') return fit(t => [
    `Mais barato no Mercado Livre: ${t}`,
    `R$ ${money(input.price)} com ${input.seller} (−${percentText(input.percent)}% em relação à oferta principal de R$ ${money(input.mainPrice)} na loja ${input.store})`,
    `Preço visto ${seenAt(input.seenAt)}, pode mudar.`,
    input.link, AFFILIATE_NOTE,
  ].join('\n'), input.title);
  return fit((t, e) => [`Novo no blog: ${t}`, e, input.link].filter(Boolean).join('\n'), input.title, input.summary);
}

/** Seller name only for official stores and MercadoLíder sellers, as in "Compare as ofertas". */
export function mlSellerLabel(offer: { seller_nickname: string; official_store: boolean; mercado_lider: string | null }) {
  return offer.official_store || offer.mercado_lider ? offer.seller_nickname : 'vendedor do Mercado Livre com reputação verde';
}

const norm = (value: string | null | undefined) => (value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+br$/, '').trim();
export const storeBlocked = (store: string | null | undefined, blocked: string[]) => !!store && blocked.some(b => norm(b) && norm(b) === norm(store));

export type SentPost = { object_id: string | null; store: string | null; department: string | null; sent_at: string; sent_price: number | null };
export type SendCheck = { ok: true } | { ok: false; action: 'cancel' | 'wait'; reason: string };

/** Every rule is checked at the moment of sending. "cancel" ends the post; "wait" keeps it approved for a later slot. */
export function checkSend(args: {
  post: { source: TelegramSource; object_id: string | null; store: string | null; department: string | null; price: number | null };
  rules: TelegramRules; now: Date; sent: SentPost[];
  current?: { available: boolean; price: number | null } | undefined;
}): SendCheck {
  const { post, rules, now, sent, current } = args;
  if (storeBlocked(post.store, rules.blocked_stores)) return { ok: false, action: 'cancel', reason: 'Loja bloqueada para o Telegram.' };
  if (post.source !== 'blog' && rules.cancel_on_price_change) {
    if (!current || !current.available || current.price === null) return { ok: false, action: 'cancel', reason: 'Preço mudou: o produto saiu do estoque ou deixou de estar disponível.' };
    if (post.price !== null && current.price > post.price + 0.005) return { ok: false, action: 'cancel', reason: `Preço mudou: subiu de R$ ${money(post.price)} para R$ ${money(current.price)}.` };
  }
  const price = current?.price ?? post.price;
  if (post.object_id && rules.repeat_days > 0) {
    const since = now.getTime() - rules.repeat_days * 86_400_000;
    const earlier = sent.filter(s => s.object_id === post.object_id && Date.parse(s.sent_at) >= since);
    if (earlier.length) {
      const lowest = Math.min(...earlier.map(s => s.sent_price ?? Infinity));
      if (!(price !== null && Number.isFinite(lowest) && price <= lowest * (1 - rules.repeat_min_drop_percent / 100) + 0.005))
        return { ok: false, action: 'cancel', reason: `Produto já postado nos últimos ${rules.repeat_days} dias sem ficar ${percentText(rules.repeat_min_drop_percent)}% mais barato.` };
    }
  }
  const hour = saoPauloParts(now).hour;
  if (hour < rules.window_start_hour || hour >= rules.window_end_hour) return { ok: false, action: 'wait', reason: `Fora do horário de envio (${rules.window_start_hour}h–${rules.window_end_hour}h).` };
  const today = saoPauloParts(now).dayKey;
  const sentToday = sent.filter(s => saoPauloParts(new Date(s.sent_at)).dayKey === today);
  if (sentToday.length >= rules.max_per_day) return { ok: false, action: 'wait', reason: `Limite de ${rules.max_per_day} posts por dia atingido.` };
  const last = sent.reduce((max, s) => Math.max(max, Date.parse(s.sent_at)), 0);
  if (last && now.getTime() - last < rules.min_interval_minutes * 60_000) return { ok: false, action: 'wait', reason: `Intervalo mínimo de ${rules.min_interval_minutes} minutos entre posts.` };
  if (post.store && sentToday.filter(s => norm(s.store) === norm(post.store)).length >= rules.max_per_store) return { ok: false, action: 'wait', reason: `Limite de ${rules.max_per_store} posts por loja hoje.` };
  if (post.department && sentToday.filter(s => s.department === post.department).length >= rules.max_per_department) return { ok: false, action: 'wait', reason: `Limite de ${rules.max_per_department} posts por departamento hoje.` };
  return { ok: true };
}
