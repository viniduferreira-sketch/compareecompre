/** Pure rules for the Telegram post queue (HTML captions, links and send-time checks); no I/O here. */
export const TELEGRAM_CHANNEL = '@compareecompre_ofertas';
export const SITE_URL = 'https://compareecompre.com';
/** Visible characters (after HTML is parsed); Telegram allows 1024 in a photo caption. */
export const CAPTION_LIMIT = 900;
/** Raw HTML stored and edited in the admin. */
export const CAPTION_RAW_LIMIT = 3000;
/** Smallest photo side sent to the channel; smaller photos go as text + button. */
export const MIN_IMAGE_SIDE = 500;
export const TELEGRAM_SOURCES = ['quedas', 'mercadolivre', 'desconto_loja', 'blog'] as const;
export type TelegramSource = typeof TELEGRAM_SOURCES[number];
export const TELEGRAM_STATUSES = ['rascunho', 'aprovado', 'enviado', 'rejeitado', 'falhou', 'cancelado'] as const;
export type TelegramStatus = typeof TELEGRAM_STATUSES[number];
export const STATUS_LABEL: Record<TelegramStatus, string> = { rascunho: 'Rascunho', aprovado: 'Aprovado', enviado: 'Enviado', rejeitado: 'Rejeitado', falhou: 'Falhou', cancelado: 'Cancelado' };
export const SOURCE_LABEL: Record<TelegramSource, string> = { quedas: 'Queda de preço', mercadolivre: 'Mais barato em outra loja', desconto_loja: 'Desconto da loja', blog: 'Artigo do blog' };
export const FLAG_LABEL: Record<string, string> = { imagem_pequena: 'imagem pequena', sem_imagem: 'sem imagem', sugerido_ia: 'sugerido por IA' };
export const AFFILIATE_NOTE = 'Link de afiliado: podemos receber comissão, sem custo para você.';
export const BUTTON_TEXT: Record<TelegramSource, string> = { quedas: '👉 Ver oferta', mercadolivre: '👉 Ver oferta', desconto_loja: '👉 Ver oferta', blog: '👉 Ler artigo' };

const CATEGORY_TAGS: Readonly<Record<string, string>> = {
  'Eletrônicos': '#Eletronicos', Moda: '#Moda', Casa: '#Casa', Celulares: '#Celulares', Games: '#Games',
  'Beleza e Saúde': '#BelezaSaude', Beleza: '#BelezaSaude', Esportes: '#Esportes', Brinquedos: '#Brinquedos',
  Automotivo: '#Automotivo', 'Ferramentas e Construção': '#FerramentasConstrucao',
  'Livros e Papelaria': '#LivrosPapelaria', 'Alimentos e Bebidas': '#AlimentosBebidas',
};
/** Only new drafts persist this category; old drafts must never acquire a tag during price refresh. */
export function withTelegramCategory(caption: string, category?: string | null): string {
  const tag = category ? CATEGORY_TAGS[category] : undefined;
  return tag ? `${tag}\n\n${caption}` : caption;
}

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
const clock = (date: Date) => { const p = saoPauloParts(date); return `${String(p.hour).padStart(2, '0')}:${p.minute}`; };

/** Telegram HTML needs only &, < and > escaped (plus quotes inside attributes). */
export const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Length Telegram counts: text after tags are removed and entities decoded. */
export const visibleLength = (html: string) => html.replace(/<[^>]*>/g, '').replace(/&(lt|gt|amp|quot);/g, '_').length;

export function postLink(pagePath: string, source: TelegramSource, postId: string, base = SITE_URL) {
  const url = new URL(pagePath, base);
  url.searchParams.set('utm_source', 'telegram');
  url.searchParams.set('utm_medium', 'social');
  url.searchParams.set('utm_campaign', source);
  url.searchParams.set('utm_content', postId);
  return url.toString();
}
export const shortLink = (code: string) => `${SITE_URL}/o/${code}`;
export const SHORT_CODE_PATTERN = /^[A-Za-z0-9]{6,12}$/;
export function newShortCode(random: (n: number) => Uint8Array = n => crypto.getRandomValues(new Uint8Array(n))) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  return [...random(7)].map(v => alphabet[v % alphabet.length]).join('');
}

const MODEL_CODE = /^(?=[^a-z]*$)(?=.*\d)(?=.*[A-Z])[A-Z0-9][A-Z0-9./-]{4,}$/;
/** Short product name: cut at the first " - ", "," or "|", drop model/SKU codes, never all caps, at most 70 characters. */
export function shortName(title: string) {
  let name = title.replace(/\s+/g, ' ').trim().split(/\s+-\s+|,|\|/)[0]!.trim();
  name = name.split(' ').filter(word => !MODEL_CODE.test(word)).join(' ').trim() || title.trim();
  if (name.length > 6 && !/\p{Ll}/u.test(name)) name = name.split(' ').map(w => w.length <= 3 ? w : w[0] + w.slice(1).toLocaleLowerCase('pt-BR')).join(' ');
  if (name.length > 70) name = `${name.slice(0, 69).replace(/\s+\S*$/, '').trimEnd()}…`;
  return name;
}

const FORBIDDEN = /(últimas unidades|ultimas unidades|só hoje|so hoje|somente hoje|apenas hoje|corra|imperd[ií]vel|aproveite j[áa]|garanta j[áa]|acaba (hoje|logo)|tempo limitado|estoque limitado|melhor do brasil|o melhor d[oa]|mais barato do brasil|nunca visto|queima de estoque)/i;
/** Copy rule for any sentence that goes into a post: no false urgency, no superlatives, no all caps. */
export function allowedSentence(text: string) {
  const t = text.trim();
  if (!t || FORBIDDEN.test(t)) return false;
  const letters = t.replace(/[^\p{L}]/gu, '');
  return !(letters.length >= 6 && !/\p{Ll}/u.test(letters));
}
export const cleanBullet = (text: string) => text.replace(/^[\s•✨✖️*-]+/u, '').replace(/\s+/g, ' ').trim().slice(0, 140);

/** Store-discount posts skip children's items, digital licences, gift cards and subscriptions. */
export function storeDiscountExcluded(p: { title: string; audience?: string | null; productType?: string | null; category?: string | null }) {
  const text = `${p.title} ${p.productType ?? ''} ${p.category ?? ''}`.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  if (/infantil|kids|bebe|baby|juvenil/.test(`${(p.audience ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()} ${text}`)) return true;
  return /\b(licenca|licencas|licence|license|digital para download|download digital|codigo digital|antivirus|software|gift ?card|cartao[- ]presente|vale[- ]presente|assinatura|subscription|mensalidade|pre-?pago|recarga)\b/.test(text);
}

/** What the price history allows us to say. */
export function historyFacts(history: Array<{ date: string; price: number }>, now: Date, current: number, previous?: number | null) {
  const since = now.getTime() - 90 * 86_400_000;
  const points = history.filter(h => Number.isFinite(h.price) && h.price > 0 && Date.parse(h.date) >= since && Date.parse(h.date) <= now.getTime());
  const days = new Set(points.map(h => h.date.slice(0, 10)));
  let lowestDays: number | null = null;
  if (days.size >= 3) {
    const span = Math.floor((now.getTime() - Math.min(...points.map(h => Date.parse(h.date)))) / 86_400_000);
    if (span >= 7 && current <= Math.min(...points.map(h => h.price)) + 0.005) lowestDays = Math.min(span, 90);
  }
  const previousSeen = !!previous && points.some(h => Math.abs(h.price - previous) <= Math.max(0.01, previous * 0.01));
  return { lowestDays, previousSeen };
}

export type ProductCaption = {
  source: 'quedas' | 'mercadolivre' | 'desconto_loja';
  title: string; store: string; price: number; previousPrice: number; percent: number; seenAt: Date;
  pixPrice?: number | null; coupon?: string | null; bullets?: string[]; weakness?: string | null; lowestDays?: number | null;
  /** Mercado Livre: seller label and the store of the page's main offer. */
  seller?: string; mainStore?: string;
  /** Store discount: true only when the "de" price is in our own 90-day history. */
  previousInHistory?: boolean;
};
export type CaptionInput = ProductCaption | { source: 'blog'; title: string; summary: string };

function productLines(c: ProductCaption, bullets: string[], weakness: string | null, title: string) {
  const name = escapeHtml(title);
  const lines: string[] = [];
  if (c.source === 'mercadolivre') {
    lines.push(`💰 <b>${name} — R$ ${money(c.previousPrice - c.price)} mais barato</b>`);
    lines.push(`Por <b>R$ ${money(c.price)}</b> no Mercado Livre${c.seller ? `, com ${escapeHtml(c.seller)}` : ''}`);
    lines.push(`Na ${escapeHtml(c.mainStore ?? 'oferta principal')}: R$ ${money(c.previousPrice)}`);
  } else {
    lines.push(`${c.source === 'quedas' ? '📉' : '🏷️'} <b>${name} — −${percentText(c.percent)}%</b>`);
    if (c.source === 'quedas') lines.push(`De <s>R$ ${money(c.previousPrice)}</s> por <b>R$ ${money(c.price)}</b> (queda no nosso histórico de preços)`);
    else if (c.previousInHistory) lines.push(`Caiu de <s>R$ ${money(c.previousPrice)}</s> para <b>R$ ${money(c.price)}</b>`);
    else lines.push(`De <s>R$ ${money(c.previousPrice)}</s> por <b>R$ ${money(c.price)}</b> (desconto informado pela loja)`);
  }
  if (c.pixPrice && c.pixPrice < c.price) lines.push(`No Pix: <b>R$ ${money(c.pixPrice)}</b>`);
  if (c.coupon) lines.push(`🎟️ Cupom: <code>${escapeHtml(c.coupon)}</code>`);
  const extra = [...bullets.map(b => `✨ ${escapeHtml(b)}`), ...(weakness ? [`✖️ ${escapeHtml(weakness)}`] : []), ...(c.lowestDays ? [`📊 Menor preço dos últimos ${c.lowestDays} dias`] : [])];
  if (extra.length) lines.push('', ...extra);
  lines.push('', `🏬 ${escapeHtml(c.source === 'mercadolivre' ? 'Mercado Livre' : c.store)} · conferido às ${clock(c.seenAt)}. O preço pode mudar.`, `<i>${AFFILIATE_NOTE}</i>`);
  return lines.join('\n');
}

/** Fixed HTML template; to fit the limit it drops the weak point, then bullets, then shortens the summary/name. */
export function buildCaption(input: CaptionInput): string {
  if (input.source === 'blog') {
    let summary = input.summary.replace(/\s+/g, ' ').trim();
    const build = () => [`📝 <b>${escapeHtml(input.title.trim())}</b>`, summary ? escapeHtml(summary) : '', '<i>Novo no blog do Compare e Compre.</i>'].filter(Boolean).join('\n\n');
    let text = build();
    while (visibleLength(text) > CAPTION_LIMIT && summary.length > 0) { summary = summary.length > 60 ? `${summary.slice(0, summary.length - 60).trimEnd()}…` : ''; text = build(); }
    return text;
  }
  let bullets = (input.bullets ?? []).map(cleanBullet).filter(allowedSentence).slice(0, 3);
  let weakness = input.weakness && allowedSentence(cleanBullet(input.weakness)) ? cleanBullet(input.weakness) : null;
  let title = shortName(input.title);
  let text = productLines(input, bullets, weakness, title);
  if (visibleLength(text) > CAPTION_LIMIT) { weakness = null; text = productLines(input, bullets, weakness, title); }
  while (visibleLength(text) > CAPTION_LIMIT && bullets.length) { bullets = bullets.slice(0, -1); text = productLines(input, bullets, weakness, title); }
  while (visibleLength(text) > CAPTION_LIMIT && title.length > 20) { title = `${title.slice(0, title.length - 10).trimEnd()}…`; text = productLines(input, bullets, weakness, title); }
  return text;
}

/** Seller name only for official stores and MercadoLíder sellers, as in "Compare as ofertas". */
export function mlSellerLabel(offer: { seller_nickname: string; official_store: boolean; mercado_lider: string | null }) {
  return offer.official_store || offer.mercado_lider ? offer.seller_nickname : 'vendedor com reputação verde';
}

const norm = (value: string | null | undefined) => (value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+br$/, '').trim();
export const storeBlocked = (store: string | null | undefined, blocked: string[]) => !!store && blocked.some(b => norm(b) && norm(b) === norm(store));

export type SentPost = { object_id: string | null; store: string | null; department: string | null; sent_at: string; sent_price: number | null; source?: string | null; brand?: string | null };
export type SendCheck = { ok: true } | { ok: false; action: 'cancel' | 'wait'; reason: string };

/** Every rule is checked at the moment of sending. "cancel" ends the post; "wait" keeps it approved for a later slot. */
export function checkSend(args: {
  post: { source: TelegramSource; object_id: string | null; store: string | null; department: string | null; price: number | null; brand?: string | null };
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
  if (post.source === 'desconto_loja' && post.brand && sentToday.some(s => s.source === 'desconto_loja' && norm(s.brand) === norm(post.brand)))
    return { ok: false, action: 'wait', reason: 'Já saiu hoje um post de desconto da loja desta marca (máximo 1 por marca por dia).' };
  return { ok: true };
}
