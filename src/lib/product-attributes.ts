/**
 * Attribute filters per product type, extracted once (import time and the bounded healer) from the
 * store's title, technical sheet, variant fields and labelled description lines, and stored in the
 * index as attr_* fields. Listings only read them. A value that is not written clearly stays absent:
 * nothing is guessed and "Sem informação" never becomes an option.
 */
import { departmentTypeValue } from './product-taxonomy';

export const ATTRIBUTES_VERSION = 4;
export const OUTDATED_ATTRIBUTES = `NOT attributes_version:${ATTRIBUTES_VERSION}`;
/** Share of a type's visible products that must carry a value before its filter is shown. */
export const ATTRIBUTE_MIN_COVERAGE = 0.5;

type Value = string | string[] | null;
type Ctx = { t: string; d: string; spec: Record<string, string>; raw: AttributeInput; dept: string; type: string };
type Order = 'count' | 'numeric' | readonly string[];
/** `only`: shown as a single "Somente …" checkbox for the value Sim; absence of the word never means Não. */
type Def = { label: string; slug: string; multi?: boolean; only?: string; order: Order; group?: boolean; measure?: boolean; read: (c: Ctx) => Value };

export type AttributeInput = {
  title?: unknown; grouped_title?: unknown; description?: unknown; attributes?: unknown; size?: unknown; colour?: unknown;
  audience?: unknown; suitable_for?: unknown; category_path?: unknown; merchant_category?: unknown; category?: unknown; product_type?: unknown;
  objectID?: unknown; group_key?: unknown; spec_attributes?: unknown;
};
export const ATTRIBUTE_INPUT_ATTRIBUTES = ['title', 'grouped_title', 'description', 'attributes', 'size', 'colour', 'audience', 'suitable_for', 'category_path', 'merchant_category', 'category', 'product_type', 'group_key', 'spec_attributes'] as const;

// ---------- text helpers ----------
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ordm: 'º', ordf: 'ª', deg: '°' };
export function decodeEntities(text: string) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, code: string) => {
    if (code[0] === '#') { const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1)); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' '; }
    return ENTITIES[code.toLowerCase()] ?? all;
  });
}
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[”“″]/g, '"').replace(/\s+/g, ' ').trim();
const str = (value: unknown) => typeof value === 'string' ? value : Array.isArray(value) ? value.filter(v => typeof v === 'string').join(' ') : '';
/** Description without markup, styles or scripts, capped so long pages cannot slow down an import. */
export function cleanDescription(value: unknown) {
  let text = decodeEntities(decodeEntities(str(value)));
  text = text.replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|li|div|tr|h\d)>/gi, '. ').replace(/<[^>]+>/g, ' ');
  return fold(text).slice(0, 4000);
}
const n = (value: string) => Number(value.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
const fmt = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const uniq = (values: Array<string | null | undefined>) => [...new Set(values.filter((v): v is string => Boolean(v)))];
const multi = (values: Array<string | null | undefined>) => { const list = uniq(values); return list.length ? list : null; };
function firstOf(texts: string[], list: ReadonlyArray<readonly [RegExp, string]>) { for (const text of texts) for (const [pattern, label] of list) if (pattern.test(text)) return label; return null; }
function allOf(text: string, list: ReadonlyArray<readonly [RegExp, string]>) { return multi(list.filter(([p]) => p.test(text)).map(([, l]) => l)); }
/** Labelled description line ("Capacidade: 10 kg", "Tensão - 220V"): the value after the label, up to the next separator. */
function labelled(d: string, labels: string) {
  const m = new RegExp(String.raw`(?:^|[\s.;|•])(?:${labels})\s*(?:\([^)]*\))?\s*[:\-–]\s*([^.;|•]{1,60})`, 'i').exec(d);
  return m?.[1]?.trim() ?? null;
}
const spec = (c: Ctx, ...names: string[]) => { for (const name of names) { const v = c.spec[name]; if (v) return v; } return null; };
function band(value: number | null, bands: ReadonlyArray<readonly [number, string]>, last: string) {
  if (value === null || !Number.isFinite(value) || value <= 0) return null;
  for (const [max, label] of bands) if (value <= max) return label;
  return last;
}

// ---------- measures ----------
function numbersWith(text: string, unit: string, min: number, max: number) {
  const out: number[] = [];
  for (const m of text.matchAll(new RegExp(String.raw`(?<![\w.,])(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s?(?:${unit})(?![a-z0-9])`, 'gi'))) { const v = n(m[1]!); if (v >= min && v <= max) out.push(v); }
  return out;
}
const firstNumber = (texts: string[], unit: string, min: number, max: number) => { for (const t of texts) { const v = numbersWith(t, unit, min, max); if (v.length) return v[0]!; } return null; };
const INCH = String.raw`"|''|polegadas?|pol\.?|inch(?:es)?`;
const inches = (texts: string[], min: number, max: number) => firstNumber(texts, INCH, min, max);
const liters = (texts: string[], min = 0.05, max = 2000) => { const l = firstNumber(texts, String.raw`l|lt|lts|litros?`, min, max); if (l !== null) return l; const ml = firstNumber(texts, 'ml', 50, 100000); return ml !== null ? ml / 1000 : null; };
const VOLTS: ReadonlyArray<readonly [RegExp, string]> = [[/\bbivolt\b|\b(?:110|127)\s?\/\s?220\s?v?\b|\b100\s?-\s?240\s?v\b/i, 'Bivolt'], [/(?<![\w.,])(?:110|115|120|127)\s?v(?:olts?)?\b/i, '127V'], [/(?<![\w.,])(?:220|230)\s?v(?:olts?)?\b/i, '220V']];
function voltage(c: Ctx) {
  const fromTitle = allOf(c.t, VOLTS);
  if (fromTitle) return fromTitle.includes('Bivolt') ? 'Bivolt' : fromTitle.length === 1 ? fromTitle[0]! : null;
  const line = labelled(c.d, 'tensao|voltagem|alimentacao eletrica|tensao de entrada') ?? spec(c, 'voltagem', 'tensao');
  const v = line ? allOf(fold(line), VOLTS) : null;
  return v ? (v.includes('Bivolt') || v.length > 1 ? 'Bivolt' : v[0]!) : null;
}
const gb = (texts: string[], min: number, max: number) => { for (const t of texts) for (const m of t.matchAll(/(?<![\w.,])(\d{1,4})\s?(gb|tb)\b/gi)) { const v = Number(m[1]) * (m[2]!.toLowerCase() === 'tb' ? 1024 : 1); if (v >= min && v <= max) return v; } return null; };
const capacityLabel = (value: number | null) => value === null ? null : value >= 1024 ? `${fmt(value / 1024)} TB` : `${value} GB`;
/** Storage capacity: an explicit SSD/storage mention, else the single large GB/TB value that is not RAM. */
function storage(c: Ctx, min = 16) {
  const fromSpec = specGb(spec(c, 'memoria interna', 'armazenamento', 'capacidade de armazenamento', 'armazenamento interno'), 65536);
  if (fromSpec && fromSpec >= min) return capacityLabel(fromSpec);
  const text = c.t;
  const slash = /(?<![\w.,])(64|128|256|512)\s?(?:gb)?\s?\/\s?(\d{1,2})\s?(?:gb|ram)?(?![\w.,\/])/i.exec(text);
  if (slash && Number(slash[2]) >= 2 && Number(slash[2]) <= 24 && min <= Number(slash[1])) return capacityLabel(Number(slash[1]));
  const lab = /\b(?:ssd|hdd?|emmc|ufs|nvme|armazenamento(?: interno)?|memoria interna)\s*(?:de\s+)?(\d{1,4})\s?(gb|tb)\b|(?<![\w.,])(\d{1,4})\s?(gb|tb)\s?(?:de\s+)?(?:ssd|hdd?|emmc|nvme|de armazenamento|armazenamento|interno|de memoria interna)\b/i.exec(text);
  if (lab) return capacityLabel(Number(lab[1] ?? lab[3]) * (((lab[2] ?? lab[4])!).toLowerCase() === 'tb' ? 1024 : 1));
  const plus = /(?<![\w.,])(\d{1,2})\s?(?:gb)?\s?\+\s?(\d{2,4})\s?(gb|tb)\b/i.exec(text);
  if (plus && Number(plus[1]) <= 24) return capacityLabel(Number(plus[2]) * (plus[3]!.toLowerCase() === 'tb' ? 1024 : 1));
  const cleaned = text.replace(/(?<![\w.,])\d{1,3}\s?gb\s?(?:de\s+)?(?:memoria\s+)?ram\b|\bram\s?(?:de\s+)?\d{1,3}\s?gb\b|\(\d+x\d+gb\)|\d+\s?gb\s?(?:g?ddr\d|de vram|vram)/gi, ' ');
  const values = uniq([...cleaned.matchAll(/(?<![\w.,])(\d{1,4})\s?(gb|tb)\b/gi)].map(m => Number(m[1]) * (m[2]!.toLowerCase() === 'tb' ? 1024 : 1)).filter(v => v >= min).map(v => String(v)));
  return values.length === 1 ? capacityLabel(Number(values[0])) : null;
}
/** "8 GB" from a technical-sheet value; plain "Memória" counts only when it is clearly RAM-sized. */
function specGb(value: string | null, max: number) { const m = value ? /(\d{1,4})\s?(gb|tb)\b/i.exec(fold(value)) : null; if (!m) return null; const v = Number(m[1]) * (m[2]!.toLowerCase() === 'tb' ? 1024 : 1); return v > 0 && v <= max ? v : null; }
function ram(c: Ctx) {
  const fromSpec = specGb(spec(c, 'memoria ram', 'ram', 'memoria ram instalada', 'capacidade da memoria ram'), 128) ?? specGb(spec(c, 'memoria'), 24);
  if (fromSpec) return `${fromSpec} GB`;
  // Marketplace titles: "256gb / 8ram", "8gb ram", "256/8".
  const short = /(?<![\w.,])(\d{1,2})\s?(?:gb\s?)?ram\b/i.exec(c.t);
  if (short && Number(short[1]) <= 24) return `${Number(short[1])} GB`;
  const slash = /(?<![\w.,])(64|128|256|512)\s?(?:gb)?\s?\/\s?(\d{1,2})\s?(?:gb)?(?![\w.,\/])/i.exec(c.t);
  if (slash && Number(slash[2]) >= 2 && Number(slash[2]) <= 24) return `${Number(slash[2])} GB`;
  const m = /(?<![\w.,])(\d{1,3})\s?gb\s?(?:de\s+)?(?:memoria\s+)?(?:ram|lpddr\d\w*|ddr\d\w*)\b|\bram\s?(?:de\s+)?(\d{1,3})\s?gb\b/i.exec(c.t);
  if (m) return `${m[1] ?? m[2]} GB`;
  const plus = /(?<![\w.,])(\d{1,2})\s?(?:gb)?\s?\+\s?(\d{2,4})\s?(?:gb|tb)\b/i.exec(c.t);
  if (plus && Number(plus[1]) <= 24) return `${plus[1]} GB`;
  // Phones and notebooks: two GB values, the smaller (<= 64 GB) is the memory and the larger is the storage.
  const values = [...c.t.matchAll(/(?<![\w.,])(\d{1,4})\s?gb\b/gi)].map(x => Number(x[1]));
  if (values.length === 2) { const [a, b] = [Math.min(...values), Math.max(...values)]; if (a <= 64 && b >= 64 && a !== b) return `${a} GB`; }
  return null;
}

// ---------- category vocabularies ----------
const SCREEN_BANDS_PHONE = [[6.09, 'Até 6 pol'], [6.49, '6,1 a 6,4 pol'], [6.69, '6,5 a 6,6 pol']] as const;
const PANELS_TV = [[/\bneo\s?qled\b/, 'Neo QLED'], [/\bmini\s?led\b/, 'Mini LED'], [/\bqned\b/, 'QNED'], [/\boled\b/, 'OLED'], [/\bqled\b/, 'QLED'], [/\bnano\s?cell\b|\bnano\s?(?:uhd|4k)\b|\b\d{2}nano/, 'NanoCell'], [/\b(?:d?led|lcd)\b|\bcrystal uhd\b|\buhd\b|\bfull hd\b|\bhd\b/, 'LED']] as const;
const PANELS_MONITOR = [[/\b(?:qd-?)?oled\b/, 'OLED'], [/\bmini\s?led\b/, 'Mini LED'], [/\b(?:fast\s|nano\s|rapid\s)?ips\b/, 'IPS'], [/\bva\b/, 'VA'], [/\btn\b/, 'TN']] as const;
function resolutionTv(c: Ctx) {
  return firstOf([c.t], [[/\b8k\b/, '8K'], [/\b4k\b|\buhd\b|\bultra hd\b|\b3840\s?x\s?2160\b/, '4K'], [/\bfull hd\b|\bfhd\b|\b1080p\b|\b1920\s?x\s?1080\b/, 'Full HD'], [/\bhd\b|\b720p\b|\b1366\s?x\s?768\b/, 'HD']])
    ?? firstOf([labelled(c.d, 'resolucao') ?? ''], [[/8k|7680/, '8K'], [/4k|uhd|3840/, '4K'], [/full hd|fhd|1920/, 'Full HD'], [/hd|1366|1280/, 'HD']]);
}
function resolutionMonitor(c: Ctx) {
  const list = [[/\b5k\d?k?\b|\b5120\s?x/, '5K'], [/\b4k\b|\buhd\b|\b3840\s?x\s?2160\b/, '4K'], [/\buwqhd\b|\bwqhd\+?\b.*\b(?:21:9|ultrawide)\b|\b3440\s?x\s?1440\b/, 'UWQHD'], [/\b(?:w?qhd|2k)\b|\b2560\s?x\s?1440\b/, 'QHD (2K)'], [/\bwfhd\b|\b2560\s?x\s?1080\b/, 'WFHD'], [/\bfull hd\b|\bfhd\b|\b1080p\b|\b1920\s?x\s?1080\b/, 'Full HD'], [/\bhd\+?\b|\b1366\s?x\s?768\b|\b1600\s?x\s?900\b|\b1440\s?x\s?900\b|\b1280\s?x/, 'HD']] as const;
  return firstOf([c.t, labelled(c.d, 'resolucao(?: maxima| nativa)?') ?? ''], list);
}
const PROCESSORS = [[/\bcore\s+ultra\s+9\b/, 'Intel Core Ultra 9'], [/\bcore\s+ultra\s+7\b/, 'Intel Core Ultra 7'], [/\bcore\s+ultra\s+5\b/, 'Intel Core Ultra 5'], [/\bcore\s+i9\b|\bci9\d/, 'Intel Core i9'], [/\bcore\s+i7\b|\bci7\d/, 'Intel Core i7'], [/\bcore\s+i5\b|\bci5\d/, 'Intel Core i5'], [/\bcore\s+i3\b|\bci3\d/, 'Intel Core i3'],
  [/\bintel\s+core\s+7\b/, 'Intel Core 7'], [/\bintel\s+core\s+5\b/, 'Intel Core 5'], [/\bintel\s+core\s+3\b/, 'Intel Core 3'], [/\bryzen\s+(?:ai\s+)?9\b/, 'AMD Ryzen 9'], [/\bryzen\s+(?:ai\s+)?7\b/, 'AMD Ryzen 7'], [/\bryzen\s+(?:ai\s+)?5\b/, 'AMD Ryzen 5'], [/\bryzen\s+(?:ai\s+)?3\b/, 'AMD Ryzen 3'],
  [/\b(?:chip\s+|apple\s+)?m5\b/, 'Apple M5'], [/\b(?:chip\s+|apple\s+)?m4\b/, 'Apple M4'], [/\b(?:chip\s+|apple\s+)?m3\b/, 'Apple M3'], [/\b(?:chip\s+|apple\s+)?m2\b/, 'Apple M2'], [/\b(?:chip\s+|apple\s+)m1\b|\bmacbook.*\bm1\b/, 'Apple M1'],
  [/\bceleron\b/, 'Intel Celeron'], [/\bpentium\b/, 'Intel Pentium'], [/\bsnapdragon\s+x\b/, 'Snapdragon X'], [/\bathlon\b/, 'AMD Athlon']] as const;
const PLATFORMS = [[/\bps5\b|\bplaystation\s?5\b|\bdualsense\b/, 'PS5'], [/\bps4\b|\bplaystation\s?4\b|\bdualshock\s?4\b/, 'PS4'], [/\bxbox\s+series\b|\bseries\s+[xs]\b/, 'Xbox Series X|S'], [/\bxbox\s+one\b/, 'Xbox One'], [/\bxbox\b(?!\s+(?:one|series))/, 'Xbox'],
  [/\bswitch\s?2\b/, 'Nintendo Switch 2'], [/\bnintendo\s+switch\b(?!\s?2)|\bswitch\s+oled\b|\bswitch\s+lite\b|\bjoy-?con\b/, 'Nintendo Switch'], [/\bpc\b|\bsteam\b|\bwindows\b/, 'PC'], [/\bmeta\s+quest\b|\bquest\s?\d\b/, 'Meta Quest']] as const;
function platforms(c: Ctx) {
  const found = allOf(c.t, PLATFORMS);
  if (!found) return null;
  // "Xbox" alone is dropped when a specific generation is named.
  return found.length > 1 ? found.filter(v => v !== 'Xbox') : found;
}
const COLORS = [[/\bpreto|\bpreta|\bblack\b|\bnegro\b|\bonix\b|\bcarbon[oe]?\b/, 'Preto'], [/\bbranc[oa]|\bwhite\b|\boff[- ]?white\b|\bgelo\b|\bneve\b|\bsnow\b/, 'Branco'], [/\bcinza|\bgr[ae]y\b|\bgrafite\b|\bchumbo\b|\bgraphite\b|\bmescla\b/, 'Cinza'],
  [/\bazul|\bblue\b|\bmarinho\b|\bnavy\b|\bjeans\b|\bindigo\b|\bceleste\b|\bturquesa\b/, 'Azul'], [/\bvermelh[oa]|\bred\b|\bscarlet\b|\bcereja\b/, 'Vermelho'], [/\bverde|\bgreen\b|\boliva\b|\bmilitar\b|\bmenta\b|\bmusgo\b/, 'Verde'], [/\bamarel[oa]|\byellow\b|\bmostarda\b/, 'Amarelo'],
  [/\brosa\b|\bpink\b|\bros[eé]\b|\bcoral\b|\bfucsia\b|\bpessego\b/, 'Rosa'], [/\broxo|\broxa\b|\bpurple\b|\blilas\b|\bvioleta\b|\blavanda\b|\buva\b/, 'Roxo'], [/\blaranja\b|\borange\b|\btangerina\b/, 'Laranja'], [/\bmarrom\b|\bbrown\b|\bcaramelo\b|\bchocolate\b|\bcafe\b|\bconhaque\b|\bcastanho\b|\bterracota\b/, 'Marrom'],
  [/\bbege\b|\bbeige\b|\bareia\b|\bnude\b|\bcreme\b|\bcaqui\b|\bkhaki\b|\bcamel\b|\bnatural\b|\bcru\b/, 'Bege'], [/\bvinho\b|\bbordo\b|\bburgundy\b|\bmarsala\b/, 'Vinho'], [/\bdourad[oa]\b|\bgold\b|\bouro\b/, 'Dourado'], [/\bprata\b|\bprateado\b|\bsilver\b/, 'Prateado'], [/\bcolorid[oa]\b|\bmulticor\b|\bestampad[oa]\b|\btie[- ]?dye\b/, 'Colorido']] as const;
const TITLE_COLORS = [[/\bpret[oa]s?\b|\bblack\b/, 'Preto'], [/\bbranc[oa]s?\b|\bwhite\b|\boff[- ]white\b/, 'Branco'], [/\bcinza\b|\bgrafite\b|\bchumbo\b/, 'Cinza'], [/\bazul\b|\bazul marinho\b|\bmarinho\b/, 'Azul'], [/\bvermelh[oa]s?\b/, 'Vermelho'], [/\bverde\b/, 'Verde'], [/\bamarel[oa]s?\b/, 'Amarelo'],
  [/\brosa\b(?! cha)|\bpink\b/, 'Rosa'], [/\broxo\b|\broxa\b|\blilas\b/, 'Roxo'], [/\blaranja\b/, 'Laranja'], [/\bmarrom\b/, 'Marrom'], [/\bbege\b|\bnude\b/, 'Bege'], [/\bvinho\b|\bbordo\b/, 'Vinho'], [/\bdourad[oa]\b/, 'Dourado'], [/\bpratead[oa]\b/, 'Prateado']] as const;
function colours(c: Ctx) {
  const raw = str(c.raw.colour) || spec(c, 'cor') || '';
  const text = fold(raw);
  if (!text || /^todo cor$|^null$|^undefined$/.test(text)) {
    // No colour field: only unambiguous colour words written in the title count.
    const found = allOf(c.t, TITLE_COLORS);
    return found ? found.slice(0, 2) : null;
  }
  const found: string[] = [];
  for (const part of text.split(/[\/,|+&]| e | and /)) { const v = firstOf([part.trim()], COLORS); if (v && !found.includes(v)) found.push(v); }
  return found.length ? found.slice(0, 3) : null;
}
const SIZE_ORDER = ['RN', 'PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG', 'EG', 'EGG', 'G1', 'G2', 'G3', 'G4', 'Único'];
const LETTER_ALIASES: Record<string, string> = { XS: 'PP', S: 'P', L: 'G', XL: 'GG', XXL: 'XGG', '2GG': 'XGG', '2XL': 'XGG', XXG: 'XGG', U: 'Único', UNICO: 'Único', 'TAMANHO UNICO': 'Único', 'TAM UNICO': 'Único', UN: 'Único', 'ONE SIZE': 'Único' };
export function normalizeSize(value: unknown): string | null {
  const raw = fold(str(value)).toUpperCase().replace(/\s+/g, ' ').trim();
  if (!raw || raw === 'NULL' || raw === 'UNDEFINED') return null;
  if (LETTER_ALIASES[raw]) return LETTER_ALIASES[raw]!;
  if (SIZE_ORDER.includes(raw)) return raw;
  const years = /^(\d{1,2})\s?(?:-|A|\/)\s?(\d{1,2})\s?ANOS?$/.exec(raw); if (years) return `${years[1]}-${years[2]} anos`;
  const year = /^(\d{1,2})\s?ANOS?$/.exec(raw); if (year) return `${year[1]} anos`;
  const months = /^(\d{1,2})\s?(?:-|A)\s?(\d{1,2})\s?M(?:ESES)?$/.exec(raw); if (months) return `${months[1]}-${months[2]} meses`;
  if (/^\d{1,2}(?:[.,]5)?$/.test(raw) && Number(raw.replace(',', '.')) <= 52) return raw.replace('.', ',');
  if (/^\d{2}\/\d{2}$/.test(raw)) return raw;
  return null;
}
function ownSize(c: Ctx) { const v = normalizeSize(c.raw.size) ?? normalizeSize(spec(c, 'tamanho')); return v ? [v] : null; }
const GENDERS: Record<string, string> = { masculino: 'Masculino', male: 'Masculino', homem: 'Masculino', men: 'Masculino', feminino: 'Feminino', female: 'Feminino', mulher: 'Feminino', women: 'Feminino', infantil: 'Infantil', menino: 'Infantil', menina: 'Infantil', meninos: 'Infantil', kids: 'Infantil', unissex: 'Unissex', unisex: 'Unissex' };
function gender(c: Ctx) {
  const parts = [...str(c.raw.audience).split(/[,/]/), ...str(c.raw.suitable_for).split(/[,/]/)].map(p => GENDERS[fold(p)]).filter(Boolean) as string[];
  if (parts.length) return uniq(parts);
  return allOf(c.t, [[/\bmasculin[oa]\b|\bmen\b|\bhomme\b|\bpour homme\b/, 'Masculino'], [/\bfeminin[oa]\b|\bwomen\b|\bfemme\b|\bpour femme\b/, 'Feminino'], [/\binfantil\b|\bkids\b|\bjuvenil\b/, 'Infantil'], [/\bunissex\b|\bunisex\b/, 'Unissex']]);
}

// ---------- extractor helpers per product family ----------
const SPORTS = [[/\bfutsal\b/, 'Futsal'], [/\bsociety\b/, 'Society'], [/\bfutebol\b|\bchuteira\b|\bgoleiro\b|\bcaneleira\b|\bcampo\b/, 'Futebol'], [/\bcorrida\b|\brunning\b|\bmaratona\b|\brun\b/, 'Corrida'], [/\bbasquete\b|\bbasketball\b|\bnba\b/, 'Basquete'],
  [/\bv[oô]lei\b|\bvoleibol\b|\bvolleyball\b/, 'Vôlei'], [/\bbeach tennis\b/, 'Beach tennis'], [/\btenis de mesa\b|\bping[- ]?pong\b/, 'Tênis de mesa'], [/\braquete\b|\btennis\b|\bpadel\b|\bsquash\b/, 'Tênis e raquetes'], [/\bnatacao\b|\bpiscina\b|\boculos de natacao\b|\btouca\b|\bswim\b/, 'Natação'],
  [/\bciclismo\b|\bbike\b|\bbicicleta\b|\bpedal\b/, 'Ciclismo'], [/\bmusculacao\b|\bacademia\b|\bhalter\b|\bfitness\b|\btreino\b|\bcrossfit\b|\bkettlebell\b|\banilha\b|\bgym\b|\btraining\b/, 'Treino e academia'], [/\byoga\b|\bpilates\b/, 'Yoga e pilates'],
  [/\bboxe\b|\bmma\b|\bmuay thai\b|\bjiu[- ]?jitsu\b|\bjud[oô]\b|\bkarat[eê]\b|\bluta\b|\bkimono\b/, 'Lutas'], [/\bhandebol\b/, 'Handebol'], [/\bskate\b/, 'Skate'], [/\bgolfe?\b/, 'Golfe'], [/\btrilha\b|\btrekking\b|\bhiking\b|\boutdoor\b|\bcamping\b/, 'Trilha e outdoor']] as const;
const FIELD = [[/\bfutsal\b|\bindoor\b|\bin\b(?=\s*$|\s+-)/, 'Futsal'], [/\bsociety\b|\btf\b|\bturf\b/, 'Society'], [/\bcampo\b|\bfg\b|\bmg\b|\bsg\b|\bag\b|\bfirm ground\b/, 'Campo']] as const;
const FAN_TYPES = [[/\bteto\b/, 'Teto'], [/\bcoluna\b/, 'Coluna'], [/\bparede\b/, 'Parede'], [/\bcirculador\b/, 'Circulador'], [/\btorre\b/, 'Torre'], [/\bexaustor\b/, 'Exaustor'], [/\bmesa\b/, 'Mesa'], [/\bportatil\b|\bmini\b|\busb\b|\bde mao\b/, 'Portátil']] as const;
const BED_SIZES = [[/\bsuper king\b/, 'Super King'], [/\bking\b/, 'King'], [/\bqueen\b/, 'Queen'], [/\bviuva\b/, 'Viúva'], [/\bcasal\b/, 'Casal'], [/\bsolteir(?:o|ao)\b/, 'Solteiro'], [/\bberco\b|\bbebe\b|\bmini ?cama\b|\binfantil\b/, 'Berço e infantil']] as const;
const MATERIALS_TEXTILE = [[/\bpercal\b/, 'Percal'], [/\bcetim\b|\bsatin/, 'Cetim'], [/\bmicrofibra\b/, 'Microfibra'], [/\bmalha\b/, 'Malha'], [/\blinho\b/, 'Linho'], [/\bveludo\b|\bplush\b|\bsoft\b|\bmanta de fleece\b|\bfleece\b/, 'Plush e soft'], [/\bpoliester\b/, 'Poliéster'], [/\balgodao\b|\b\d{3,4} fios\b/, 'Algodão']] as const;
const CONNECTIONS_AUDIO = [[/\bbluetooth\b|\btws\b/, 'Bluetooth'], [/\bsem fio\b|\bwireless\b|\b2[.,]4\s?ghz\b|\blightspeed\b/, 'Sem fio'], [/\bcom fio\b|\bcabo\b|\bp2\b|\bp3\b|\b3[.,]5\s?mm\b|\busb\b/, 'Com fio']] as const;
function audioConnection(c: Ctx) { const v = allOf(c.t, CONNECTIONS_AUDIO); if (!v) return null; return v.includes('Bluetooth') || v.includes('Sem fio') ? v.filter(x => x !== 'Com fio' || /\bcom fio\b|\bp2\b|\b3[.,]5\s?mm\b/.test(c.t)) : v; }
const HEADPHONE_TYPES = [[/\bheadset\b/, 'Headset'], [/\btws\b|\bearbuds?\b|\bintra[- ]?auricular\b|\bin[- ]?ear\b|\bauricular\b|\bbuds\b|\bair\s?pods\b/, 'Intra-auricular'], [/\bover[- ]?ear\b|\bheadphone\b|\bsupra[- ]?auricular\b|\bon[- ]?ear\b|\bheadfone\b|\bfone de ouvido (?:sem fio |bluetooth )?(?:over|supra|on)\b/, 'Headphone'], [/\bcondução ossea\b|\bconducao ossea\b|\bopen[- ]?ear\b/, 'Condução óssea']] as const;
const HAIR_TYPES = [[/\bshampoo\b/, 'Shampoo'], [/\bcondicionador\b/, 'Condicionador'], [/\bmascara\b/, 'Máscara'], [/\bleave[- ]?in\b|\bfinalizador\b|\bcreme para pentear\b/, 'Finalizador e leave-in'], [/\boleo\b|\bserum\b|\bampola\b/, 'Óleo e sérum'], [/\bsecador\b/, 'Secador'],
  [/\bchapinha\b|\bprancha\b|\bescova (?:alisadora|secadora|rotativa|hot)\b|\bhot brush\b/, 'Chapinha e escova'], [/\bmodelador\b|\bbabyliss\b|\bcachead/, 'Modelador'], [/\btintura\b|\bcoloracao\b|\btonalizante\b/, 'Coloração'], [/\bescova\b|\bpente\b/, 'Escova e pente'], [/\bkit\b/, 'Kit']] as const;
const SKIN_TYPES = [[/\bprotetor solar\b|\bfps\s?\d|\bspf\s?\d|\bbronzeador\b|\bpos[- ]sol\b/, 'Proteção solar'], [/\bserum\b|\bvitamina c\b|\bacido\b|\bretinol\b|\bniacinamida\b/, 'Sérum e tratamento'], [/\bsabonete\b|\bgel de limpeza\b|\blimpeza\b|\bdemaquilante\b|\bagua micelar\b|\bmicelar\b/, 'Limpeza'],
  [/\besfoliante\b|\bpeeling\b/, 'Esfoliante'], [/\btonico\b/, 'Tônico'], [/\bolhos\b|\bolheiras\b|\bpalpebras\b/, 'Área dos olhos'], [/\bmascara facial\b|\bmascara\b/, 'Máscara'], [/\bhidratante\b|\bcreme\b|\blocao\b|\bmanteiga\b|\boleo corporal\b|\bgel\b/, 'Hidratante'], [/\bdesodorante\b/, 'Desodorante']] as const;
const SUPPLEMENTS = [[/\bwhey\b/, 'Whey protein'], [/\bcreatina\b|\bcreawee\b/, 'Creatina'], [/\bcolageno\b/, 'Colágeno'], [/\bpre[- ]treino\b/, 'Pré-treino'], [/\bbcaa\b|\baminoacido/, 'Aminoácidos'], [/\bproteina\b|\bprotein\b|\bnutren\b|\bdieta enteral\b|\bcomplemento alimentar\b/, 'Proteína e complemento'], [/\bvitamina\b|\bmultivitaminico\b|\bomega\b|\bmagnesio\b|\bzinco\b|\bferro\b/, 'Vitaminas e minerais'], [/\bhidrat|\bisotonico\b|\beletrolit|\bpedialyte\b/, 'Hidratação']] as const;
const CONCENTRATIONS = [[/\bextrait\b|\bparfum\b(?! de)|\belixir\b/, 'Parfum'], [/\beau de parfum\b|\bedp\b/, 'Eau de Parfum'], [/\beau de toilette\b|\bedt\b/, 'Eau de Toilette'], [/\beau de cologne\b|\bcolonia\b|\bedc\b|\bdeo colonia\b/, 'Colônia'], [/\bbody splash\b|\bbody mist\b|\bsplash\b/, 'Body splash'], [/\bperfume capilar\b|\bhair mist\b/, 'Perfume capilar']] as const;
function concentration(c: Ctx) {
  // "Eau de Parfum" contains "parfum": test the longer names first.
  const ordered = [CONCENTRATIONS[1], CONCENTRATIONS[2], CONCENTRATIONS[3], CONCENTRATIONS[4], CONCENTRATIONS[5], CONCENTRATIONS[0]] as const;
  return firstOf([c.t, labelled(c.d, 'concentracao|tipo de fragrancia|tipo') ?? ''], ordered as ReadonlyArray<readonly [RegExp, string]>);
}
const LEGO_THEMES = ['star wars', 'harry potter', 'marvel', 'dc', 'city', 'technic', 'friends', 'ninjago', 'disney', 'minecraft', 'creator', 'icons', 'speed champions', 'jurassic world', 'duplo', 'botanica', 'colecao botanica', 'ideas', 'architecture', 'art', 'super mario', 'sonic', 'pokemon', 'one piece', 'avatar', 'wednesday', 'dreamzzz', 'animal crossing', 'fortnite', 'wicked', 'spidey', 'gabby', 'bluey', 'f1', 'batman', 'the lord of the rings', 'senhor dos aneis', 'minifiguras', 'classic', 'editions', 'brickheadz', 'monkie kid'];
const THEME_LABELS: Record<string, string> = { 'star wars': 'Star Wars', 'harry potter': 'Harry Potter', marvel: 'Marvel', dc: 'DC', city: 'City', technic: 'Technic', friends: 'Friends', ninjago: 'Ninjago', disney: 'Disney', minecraft: 'Minecraft', creator: 'Creator', icons: 'Icons', 'speed champions': 'Speed Champions', 'jurassic world': 'Jurassic World', duplo: 'Duplo', botanica: 'Coleção Botânica', 'colecao botanica': 'Coleção Botânica', ideas: 'Ideas', architecture: 'Architecture', art: 'Art', 'super mario': 'Super Mario', sonic: 'Sonic', pokemon: 'Pokémon', 'one piece': 'One Piece', avatar: 'Avatar', wednesday: 'Wandinha', dreamzzz: 'DREAMZzz', 'animal crossing': 'Animal Crossing', fortnite: 'Fortnite', wicked: 'Wicked', spidey: 'Marvel', gabby: 'A Casa Mágica da Gabby', bluey: 'Bluey', f1: 'F1', batman: 'DC', 'the lord of the rings': 'O Senhor dos Anéis', 'senhor dos aneis': 'O Senhor dos Anéis', minifiguras: 'Minifiguras', classic: 'Classic', editions: 'Editions', brickheadz: 'BrickHeadz', 'monkie kid': 'Monkie Kid' };
const FRANCHISES = [[/\bstar wars\b|\bmandalorian\b|\bgrogu\b/, 'Star Wars'], [/\bharry potter\b|\bhogwarts\b/, 'Harry Potter'], [/\bmarvel\b|\bhomem[- ]aranha\b|\bspider[- ]?man\b|\bvingadores\b|\bavengers\b|\bwolverine\b|\bdeadpool\b|\bspidey\b/, 'Marvel'], [/\bdc comics\b|\bbatman\b|\bsuperman\b|\bmulher[- ]maravilha\b|\bcoringa\b|\bjoker\b/, 'DC'],
  [/\bpokemon\b|\bpikachu\b/, 'Pokémon'], [/\bdisney\b|\bmickey\b|\bminnie\b|\bfrozen\b|\bstitch\b|\bprincesa\b|\btoy story\b|\bpixar\b|\bencanto\b|\bmoana\b/, 'Disney e Pixar'], [/\bbarbie\b/, 'Barbie'], [/\bhot wheels\b/, 'Hot Wheels'], [/\bsuper mario\b|\bmario\b|\bnintendo\b|\bzelda\b/, 'Nintendo'],
  [/\bsonic\b/, 'Sonic'], [/\bone piece\b|\bnaruto\b|\bdragon ball\b|\bbleach\b|\bdemon slayer\b|\bjujutsu\b|\bmy hero\b|\banime\b|\bchainsaw\b/, 'Anime'], [/\bpatrulha canina\b|\bpaw patrol\b/, 'Patrulha Canina'], [/\bbluey\b/, 'Bluey'], [/\bminecraft\b/, 'Minecraft'], [/\bfortnite\b/, 'Fortnite'], [/\bjurassic\b|\bdinossauro/, 'Jurassic World e dinossauros'],
  [/\bstranger things\b/, 'Stranger Things'], [/\bfriends\b/, 'Friends'], [/\bninjago\b/, 'Ninjago'], [/\bbaby alive\b/, 'Baby Alive'], [/\bour generation\b/, 'Our Generation'], [/\bmundo bita\b/, 'Mundo Bita'], [/\bpeppa\b/, 'Peppa Pig'], [/\bgabby\b/, 'A Casa Mágica da Gabby'], [/\bstreet fighter\b|\bmortal kombat\b|\bplaystation\b|\bxbox\b|\bhalo\b|\bgod of war\b|\bfive nights\b|\bresident evil\b|\bthe last of us\b|\bcall of duty\b/, 'Games'], [/\bfutebol\b|\bnba\b|\bnfl\b/, 'Esportes']] as const;
function franchise(c: Ctx) {
  const lego = /\blego(?:®|\(r\))?\s+([a-z0-9 ]+?)(?:™|®|\s+-|\s+–|:|$)/i.exec(fold(str(c.raw.title)).replace(/[®™]/g, ' ').replace(/\s+/g, ' '));
  if (lego) { const theme = lego[1]!.trim(); const key = LEGO_THEMES.find(k => theme === k || theme.startsWith(k + ' ')); if (key) return THEME_LABELS[key]!; }
  return firstOf([c.t], FRANCHISES);
}
function ageRange(c: Ctx) {
  const m = /(?<![\w.,])(\d{1,2})\s?(?:\+|anos\s?\+|\+\s?anos)(?![\w])|\b(?:idade|faixa etaria|a partir de|indicado para)\s*(?:recomendada)?\s*[:\-]?\s*(?:a partir de\s*)?(\d{1,2})\s?(?:\+|anos|meses)/i.exec(c.t)
    ?? /\b(?:idade|faixa etaria)(?: recomendada| indicada)?\s*[:\-]?\s*(?:a partir de\s*|acima de\s*)?(\d{1,2})\s?(\+|anos|meses)|\ba partir de (\d{1,2})\s?(anos|meses)\b/i.exec(c.d);
  if (!m) return null;
  const months = /meses/.test(m[0]);
  const age = Number(m[1] ?? m[2] ?? m[3]);
  if (!Number.isFinite(age) || age > 18) return null;
  if (months || age <= 2) return '0 a 2 anos';
  return age <= 4 ? '3 a 4 anos' : age <= 7 ? '5 a 7 anos' : age <= 11 ? '8 a 11 anos' : age <= 17 ? '12 a 17 anos' : '18+ anos';
}
function pieces(c: Ctx) {
  const m = /(?<![\w.,])(\d{1,2}\.\d{3}|\d{1,5})\s?(?:pecas|pcs|pecinhas)\b/i.exec(c.t) ?? /\b(?:n(?:umero|o|º)? de pecas|quantidade de pecas|pecas)\s*[:\-]\s*(\d{1,2}\.\d{3}|\d{1,5})\b|\b(?:contem|com|de)\s(\d{1,2}\.\d{3}|\d{2,5})\s?pecas\b/i.exec(c.d);
  const v = m ? n((m[1] ?? m[2])!) : null;
  return band(v, [[100, 'Até 100 peças'], [300, '101 a 300 peças'], [500, '301 a 500 peças'], [1000, '501 a 1.000 peças'], [2000, '1.001 a 2.000 peças']], 'Mais de 2.000 peças');
}
const GPU = /\b(rtx|gtx)\s?(\d{4}|\d{3})(\s?ti\b|\s?super\b)?|\b(rx)\s?(\d{4})(\s?xt[x]?\b|\s?gre\b|\s?le\b)?|\b(?:intel\s+)?arc\s+([ab]\d{3})\b/i;
function gpu(c: Ctx) {
  const m = GPU.exec(c.t);
  if (!m) return null;
  if (m[1]) return `GeForce ${m[1].toUpperCase()} ${m[2]}${m[3] ? ' ' + m[3].trim().replace(/^ti$/i, 'Ti').replace(/^super$/i, 'Super') : ''}`;
  if (m[4]) return `Radeon RX ${m[5]}${m[6] ? ' ' + m[6].trim().toUpperCase() : ''}`;
  return `Intel Arc ${m[7]!.toUpperCase()}`;
}
function vram(c: Ctx) { const m = /(?<![\w.,])(\d{1,2})\s?gb?\s?(?:g?ddr\d\w?|de vram|vram|\b(?=\s?nvidia|\s?amd|\s?geforce|\s?radeon))/i.exec(c.t) ?? /\b(?:oc|twin x2|windforce|eagle|ventus|aero|dual|gaming)\s?(?:[\w-]+\s)?(\d{1,2})g\b/i.exec(c.t); return m ? `${Number(m[1])} GB` : null; }
function wifi(c: Ctx) {
  // Title first, then the technical sheet, then the store description (generation names only).
  const strict = [[/\bwi-?fi\s?7\b|\bbe\d{4,5}\b/, 'Wi-Fi 7'], [/\bwi-?fi\s?6e\b|\baxe\d{4,5}\b/, 'Wi-Fi 6E'], [/\bwi-?fi\s?6\b|\bax\d{4,5}\b|\b802\.11\s?ax\b/, 'Wi-Fi 6'], [/\bwi-?fi\s?5\b|\b802\.11\s?ac\b/, 'Wi-Fi 5'], [/\bwi-?fi\s?4\b|\b802\.11\s?n\b/, 'Wi-Fi 4']] as const;
  return firstOf([c.t, fold(spec(c, 'wi-fi', 'wifi', 'padrao wi-fi', 'padroes wi-fi', 'padrao de rede sem fio', 'padroes de rede sem fio', 'protocolo wi-fi', 'rede sem fio') ?? '')], [[/\bwi-?fi\s?7\b|\bbe\d{3,5}\b/, 'Wi-Fi 7'], [/\bwi-?fi\s?6e\b|\baxe\d{3,5}\b/, 'Wi-Fi 6E'], [/\bwi-?fi\s?6\b|\bax\s?\d{3,5}\b|\b802\.11ax\b/, 'Wi-Fi 6'], [/\bwi-?fi\s?5\b|\bac\s?\d{3,4}\b|\b802\.11ac\b|\bdual band\b/, 'Wi-Fi 5'], [/\bwi-?fi\s?4\b|\bn\s?(?:150|300|450|600)\b|\b802\.11n\b/, 'Wi-Fi 4']]) ?? firstOf([c.d], strict)
    // A wireless device sold as 150/300 Mbps is the single-band 802.11n (N150/N300) class.
    ?? (/\b(?:wi-?fi|wireless|sem fio|repetidor|access point)\b/.test(c.t) && /(?<![\w.,])(?:150|300)\s?mbps\b/.test(c.t) && !/\b(?:ac|ax)\s?\d{3,4}\b|\bdual band\b/.test(c.t) ? 'Wi-Fi 4' : null);
}
const TOOL_POWER = [[/\bbateria\b|\bsem fio\b|\bcordless\b|\b(?:12|18|20|36|40|54|60)\s?v\b(?!.*\b(?:127|220)\s?v)/, 'Bateria'], [/\bpneumatic[oa]\b|\bar comprimido\b/, 'Pneumática'], [/\bgasolina\b|\bcombust(?:ao|ivel)\b|\b\d{2,3}\s?cc\b|\b2 tempos\b|\b4 tempos\b/, 'A combustão'],
  [/\beletric[oa]\b|\b\d{3,4}\s?w\b|\bbivolt\b|\b(?:127|220)\s?v\b/, 'Elétrica com fio']] as const;
function toolPower(c: Ctx) {
  const v = firstOf([c.t], TOOL_POWER);
  if (v) return v;
  return /\b(?:chave|alicate|martelo|serrote|trena|nivel|esquadro|lima|formao|grampo|torques|soquete|catraca|estilete|espatula|desempenadeira|colher de pedreiro|pa |enxada|picareta|marreta|talhadeira|ponteiro|tesoura|arco de serra|jogo de chaves|kit de chaves|bits)\b/.test(c.t) ? 'Manual' : null;
}
function toolVolt(c: Ctx) {
  const battery = /(?<![\w.,])(12|18|20|36|40|54|60)\s?v(?:olts?)?\b/.exec(c.t);
  if (battery && !/\b(?:127|220)\s?v\b/.test(c.t)) return `${battery[1]}V (bateria)`;
  return voltage(c);
}
function powerW(texts: string[], min: number, max: number) { for (const t of texts) { const v = numbersWith(t, String.raw`w|watts?|w\s?rms`, min, max); if (v.length) return Math.max(...v); } return null; }
const BOOK_SUBJECTS = [[/\bromance\b|\bficcao\b|\bliteratura\b|\bconto\b|\bpoesia\b/, 'Literatura e ficção'], [/\binfantil\b|\bcolorir\b|\bhistoria para criancas\b|\bjuvenil\b/, 'Infantil e juvenil'], [/\bautoajuda\b|\bdesenvolvimento pessoal\b|\bfinancas pessoais\b|\bhabitos\b/, 'Autoajuda'], [/\bnegocios\b|\badministracao\b|\bmarketing\b|\blideranca\b|\bempreend/, 'Negócios'], [/\bculinaria\b|\breceitas\b/, 'Culinária'], [/\bhistoria\b|\bbiografia\b/, 'História e biografia'], [/\breligi|\bbiblia\b|\bespiritual/, 'Religião'], [/\bmanga\b|\bhq\b|\bquadrinhos\b|\bgraphic novel\b/, 'HQs e mangás'], [/\bconcurso\b|\bdidatico\b|\bvestibular\b|\benem\b|\bdireito\b|\bmedicina\b|\bengenharia\b/, 'Estudos e técnicos']] as const;
const FOOD_TYPES = [[/\bvinho\b|\bespumante\b|\bcerveja\b|\bwhisky\b|\bvodka\b|\bgin\b|\bcachaca\b|\blicor\b/, 'Bebidas alcoólicas'], [/\bcafe\b|\bcapsula\b|\bcha\b/, 'Café e chá'], [/\bazeite\b|\boleo\b|\bvinagre\b|\bmolho\b|\btempero\b|\bsal\b|\bpimenta\b|\bcondimento\b|\balcaparra\b|\bmostarda\b/, 'Azeites, molhos e temperos'],
  [/\bchocolate\b|\bdoce\b|\bgeleia\b|\bmel\b|\bbiscoito\b|\bbolacha\b|\bbombom\b|\bbala\b|\bdoce de leite\b|\bcookie/, 'Doces e chocolates'], [/\bfrango\b|\bcarne\b|\bpeixe\b|\bstrogonoff\b|\bfeijao\b|\barroz\b|\bmacarrao\b|\bespaguete\b|\bmassa\b|\bpupunha\b|\blegume|\bpronto\b|\bso aquecer\b|\bsopa\b|\bfeijoada\b/, 'Refeições e grãos'],
  [/\bsuco\b|\bagua\b|\brefrigerante\b|\bisotonico\b|\bkombucha\b|\bleite\b/, 'Bebidas não alcoólicas'], [/\bcastanha\b|\bnoz\b|\bamendoa\b|\bgranola\b|\baveia\b|\bsemente\b|\bchia\b|\bfruta seca\b|\bdamasco\b|\btamara\b/, 'Castanhas, grãos e cereais']] as const;
const MOTO_MODELS = [[/\bcg\b|\btitan\b|\bfan\b|\bstart 160\b/, 'Honda CG (Titan, Fan, Start)'], [/\bbiz\b|\bpop\b/, 'Honda Biz e Pop'], [/\bbros\b|\bnxr\b/, 'Honda Bros (NXR)'], [/\bxre\b/, 'Honda XRE'], [/\bcb\s?(?:250|300)\b|\btwister\b/, 'Honda CB 250/300 e Twister'], [/\bcb\s?500\b|\bhornet\b|\bcb\s?650\b/, 'Honda CB 500/650 e Hornet'], [/\bpcx\b|\belite\b|\badv\b|\bsh\s?150\b/, 'Honda scooters (PCX, ADV, Elite)'], [/\bafrica twin\b|\bnc\s?750\b/, 'Honda Africa Twin e NC 750'],
  [/\bfazer\b|\bys\s?250\b/, 'Yamaha Fazer'], [/\bfactor\b|\bybr\b/, 'Yamaha Factor e YBR'], [/\blander\b|\bcrosser\b|\bxtz\b|\btenere\b/, 'Yamaha Lander, Crosser e Ténéré'], [/\bn-?max\b|\bxmax\b|\bneo\b|\bfluo\b/, 'Yamaha scooters (NMax, XMax, Neo)'], [/\bmt-?0?3\b|\br3\b|\bmt-?0?7\b|\bmt-?0?9\b|\bmt-?15\b/, 'Yamaha MT e R3'],
  [/\bduke\b|\bktm\b/, 'KTM'], [/\bbmw\b|\bg\s?310\b|\bgs\b|\bf\s?850\b|\br\s?1250\b/, 'BMW'], [/\bkawasaki\b|\bninja\b|\bz\s?(?:400|650|900)\b|\bversys\b/, 'Kawasaki'], [/\bsuzuki\b|\byes\b|\bintruder\b|\bv-?strom\b|\bgsx\b/, 'Suzuki'], [/\btriumph\b|\btiger\b|\bstreet triple\b/, 'Triumph'], [/\bharley\b/, 'Harley-Davidson'], [/\bshineray\b|\bdafra\b|\bhaojue\b/, 'Shineray, Dafra e Haojue']] as const;
const APPLIANCE_FOR = [[/\bar[- ]?condicionado\b|\bsplit\b|\bevaporadora\b|\bcondensadora\b/, 'Ar-condicionado'], [/\blava e seca\b|\blavadora\b|\bmaquina de lavar\b|\blava roupas?\b|\btanquinho\b|\bsecadora\b/, 'Lavadora e secadora'], [/\bgeladeira\b|\brefrigerador\b|\bfreezer\b|\bfrigobar\b/, 'Geladeira e freezer'],
  [/\bmicro[- ]?ondas\b/, 'Micro-ondas'], [/\blava[- ]?loucas\b/, 'Lava-louças'], [/\bfogao\b|\bcooktop\b|\bforno\b|\bcoifa\b/, 'Fogão, forno e coifa'], [/\baspirador\b/, 'Aspirador'], [/\bliquidificador\b|\bnutribullet\b|\bprocessador\b|\bbatedeira\b|\bmixer\b/, 'Liquidificador e processador'], [/\bpurificador\b|\bbebedouro\b|\bfiltro de agua\b/, 'Purificador e bebedouro'], [/\bventilador\b/, 'Ventilador'], [/\bcafeteira\b/, 'Cafeteira'], [/\btv\b|\btelevisor\b|\bmonitor\b/, 'TV e monitor']] as const;

function frostFree(c: Ctx) {
  const sheet = fold(spec(c, 'frost free', 'sistema de degelo', 'degelo', 'tipo de degelo') ?? '');
  if (/\bfrost[\s-]?free\b/.test(c.t) || /^sim\b|frost[\s-]?free|automatico/.test(sheet)) return 'Sim';
  if (/\bdegelo\b|\bcycle defrost\b|\bdefrost\b/.test(c.t) || /^nao\b|manual|cycle defrost|seco/.test(sheet)) return 'Não';
  if (/\bfrost[\s-]?free\b/.test(c.d)) return 'Sim';
  return /\bdegelo (?:manual|seco)\b|\bcycle defrost\b/.test(c.d) ? 'Não' : null;
}
const AC_TYPES = [[/\bclimatizador\b/, 'Climatizador'], [/\bcortina de ar\b/, 'Cortina de ar'], [/\bmulti[- ]?split\b|\bbi[- ]?split\b|\btri[- ]?split\b/, 'Multi split'], [/\bcass?ete\b|\bcasste\b/, 'Cassete'], [/\bpiso[- ]?teto\b|\bteto\b/, 'Piso-teto'], [/\bjanela\b/, 'Janela'], [/\bportatil\b/, 'Portátil'], [/\bsplit\b|\bhi[- ]?wall\b|\bparede\b/, 'Split']] as const;
/** Air-conditioner kind: title, then the technical sheet, then the store description. */
function acType(c: Ctx) {
  return firstOf([c.t, fold(spec(c, 'tipo', 'tipo de ar condicionado', 'tipo de ar-condicionado') ?? '')], AC_TYPES)
    // Descriptions only decide installation kinds named outright (a portable unit's text also mentions its window kit).
    ?? firstOf([c.d.slice(0, 400)], [[/\bmulti[- ]?split\b/, 'Multi split'], [/\bcass?ete\b/, 'Cassete'], [/\bpiso[- ]?teto\b/, 'Piso-teto'], [/\bsplit\b|\bhi[- ]?wall\b/, 'Split']]);
}

// ---------- attribute definitions ----------
const L = (label: string, slug: string, read: Def['read'], order: Order = 'count', extra: Partial<Def> = {}): Def => ({ label, slug, read, order, ...extra });
export const ATTRIBUTE_DEFS = {
  attr_genero: L('Gênero', 'genero', gender, ['Masculino', 'Feminino', 'Unissex', 'Infantil'], { multi: true }),
  attr_tamanho: L('Tamanho', 'tamanho', ownSize, SIZE_ORDER, { multi: true, group: true }),
  attr_cor: L('Cor', 'cor', colours, 'count', { multi: true }),
  attr_modalidade: L('Modalidade', 'modalidade', c => allOf(c.t, SPORTS)?.slice(0, 2) ?? null, 'count', { multi: true }),
  attr_campo: L('Tipo de campo', 'campo', c => allOf(c.t, FIELD), ['Campo', 'Society', 'Futsal'], { multi: true }),
  attr_voltagem: L('Voltagem', 'voltagem', voltage, ['127V', '220V', 'Bivolt']),
  attr_tela_tv: L('Tamanho da tela', 'polegadas', c => { const v = inches([c.t], 19, 120) ?? (() => { const m = /\b(?:tv|televisor)\s+(\d{2,3})\b(?!\s?(?:hz|w|gb|cm|mm))|\b(?:oled|qned|un|qn|ls)(\d{2})[a-z]|\b(\d{2})(?:nano|qned|ua|uq|ur|ut|nu|uh|um|lq|lm|up|us)\d/i.exec(c.t); const x = m ? Number(m[1] ?? m[2] ?? m[3]) : null; return x && x >= 19 && x <= 120 ? x : null; })(); return v ? `${fmt(Math.round(v))} pol` : null; }, 'numeric'),
  attr_tela_monitor: L('Tamanho da tela', 'polegadas', c => { const v = inches([c.t, labelled(c.d, 'tamanho da tela|tela') ?? ''], 10, 60); return v ? `${fmt(v)} pol` : null; }, 'numeric'),
  attr_tela_notebook: L('Tela', 'tela', c => { const v = inches([c.t], 10, 19) ?? (() => { const m = /(?<![\w.,])(1[0-8](?:[.,]\d)?)\s?(?=(?:fhd\+?|full hd|wuxga|wqxga|qhd\+?|uhd|oled|ips|hd\+?|2\.?5k|3k|2k|retina)\b)/i.exec(c.t); return m ? n(m[1]!) : null; })(); return v ? `${fmt(v)} pol` : null; }, 'numeric'),
  attr_tela_celular: L('Tamanho da tela', 'tela', c => band(inches([fold(spec(c, 'tamanho da tela') ?? ''), c.t, labelled(c.d, 'tamanho da tela|tela') ?? ''], 3, 9), SCREEN_BANDS_PHONE, '6,7 pol ou mais'), ['Até 6 pol', '6,1 a 6,4 pol', '6,5 a 6,6 pol', '6,7 pol ou mais']),
  attr_tela_tablet: L('Tamanho da tela', 'tela', c => { const v = inches([c.t], 7, 15); return v ? `${fmt(v)} pol` : null; }, 'numeric'),
  attr_caixa_relogio: L('Tamanho da caixa', 'caixa', c => { const m = /(?<![\w.,])(\d{2})\s?mm\b/.exec(c.t); const v = m ? Number(m[1]) : null; return v && v >= 30 && v <= 55 ? `${v} mm` : null; }, 'numeric'),
  attr_conexao_relogio: L('Conexão', 'conexao', c => firstOf([c.t], [[/\bcellular\b|\blte\b|\b4g\b|\besim\b/, 'GPS + rede celular'], [/\bgps\b/, 'GPS'], [/\bbluetooth\b|\bchamadas\b|\bsmartwatch\b/, 'Bluetooth']])),
  attr_resolucao_tv: L('Resolução', 'resolucao', resolutionTv, ['HD', 'Full HD', '4K', '8K']),
  attr_resolucao_monitor: L('Resolução', 'resolucao', resolutionMonitor, ['HD', 'Full HD', 'WFHD', 'QHD (2K)', 'UWQHD', '4K', '5K']),
  attr_painel_tv: L('Tipo de painel', 'painel', c => firstOf([c.t], PANELS_TV)),
  attr_painel_monitor: L('Tipo de painel', 'painel', c => firstOf([c.t, labelled(c.d, 'tipo de painel|painel|tecnologia do painel') ?? ''], PANELS_MONITOR)),
  attr_smart_tv: L('Smart TV', 'smart', c => /\bsmart\b|\bwebos\b|\btizen\b|\bgoogle tv\b|\bandroid tv\b|\broku\b|\bvidaa\b/.test(c.t) ? 'Sim' : /\bnao smart\b|\bsem smart\b/.test(c.t) ? 'Não' : null, ['Sim', 'Não']),
  attr_hz: L('Taxa de atualização', 'hz', c => { const v = firstNumber([c.t, labelled(c.d, 'taxa de atualizacao|frequencia') ?? ''], 'hz', 50, 600); return v ? `${v} Hz` : null; }, 'numeric'),
  attr_processador: L('Processador', 'processador', c => firstOf([c.t], PROCESSORS)),
  attr_ram: L('Memória RAM', 'ram', ram, 'numeric'),
  attr_armazenamento: L('Armazenamento', 'armazenamento', c => storage(c), 'numeric'),
  attr_capacidade_gb: L('Capacidade', 'capacidade', c => capacityLabel(gb([c.t], 1, 65536)), 'numeric'),
  attr_interface_ssd: L('Interface', 'interface', c => firstOf([c.t], [[/\bnvme\b|\bpcie\b|\bm\.2\s+2280\b.*\bpci/, 'NVMe'], [/\bsata\b|\b2[.,]5"/, 'SATA'], [/\busb\b|\bportatil\b|\bexterno\b/, 'Externo (USB)']])),
  attr_ddr: L('Tipo de memória', 'ddr', c => firstOf([c.t], [[/\bddr5\b/, 'DDR5'], [/\bddr4\b/, 'DDR4'], [/\bddr3\b/, 'DDR3']]), ['DDR3', 'DDR4', 'DDR5']),
  attr_capacidade_ram: L('Capacidade', 'capacidade', c => { const m = /(?<![\w.,])(\d{1,3})\s?gb\b/i.exec(c.t); return m ? `${Number(m[1])} GB` : null; }, 'numeric'),
  attr_socket: L('Soquete', 'soquete', c => firstOf([c.t], [[/\bam5\b/, 'AMD AM5'], [/\bam4\b/, 'AMD AM4'], [/\blga\s?1851\b/, 'Intel LGA 1851'], [/\blga\s?1700\b/, 'Intel LGA 1700'], [/\blga\s?1200\b/, 'Intel LGA 1200'], [/\blga\s?1151\b/, 'Intel LGA 1151']])),
  attr_linha_cpu: L('Linha', 'linha', c => firstOf([c.t], PROCESSORS)),
  attr_potencia_fonte: L('Potência', 'potencia', c => { const v = powerW([c.t], 200, 2000); return band(v, [[500, 'Até 500 W'], [650, '501 a 650 W'], [850, '651 a 850 W'], [1000, '851 a 1.000 W']], 'Acima de 1.000 W'); }, ['Até 500 W', '501 a 650 W', '651 a 850 W', '851 a 1.000 W', 'Acima de 1.000 W']),
  attr_80plus: L('Certificação', 'certificacao', c => firstOf([c.t], [[/\btitanium\b/, '80 Plus Titanium'], [/\bplatinum\b/, '80 Plus Platinum'], [/\bgold\b/, '80 Plus Gold'], [/\bsilver\b/, '80 Plus Silver'], [/\bbronze\b/, '80 Plus Bronze'], [/\b80 plus white\b|\b80 plus\b(?!\s+(?:bronze|silver|gold|platinum|titanium))/, '80 Plus White']]), ['80 Plus White', '80 Plus Bronze', '80 Plus Silver', '80 Plus Gold', '80 Plus Platinum', '80 Plus Titanium']),
  attr_conexao_audio: L('Conexão', 'conexao', audioConnection, 'count', { multi: true }),
  attr_tipo_fone: L('Tipo', 'tipo', c => firstOf([c.t], HEADPHONE_TYPES)),
  attr_conexao_periferico: L('Conexão', 'conexao', c => firstOf([c.t], [[/\bsem fio\b|\bwireless\b|\bbluetooth\b|\blightspeed\b|\b2[.,]4\s?ghz\b|\bhyperspeed\b/, 'Sem fio'], [/\bcom fio\b|\busb\b|\bcabo\b/, 'Com fio']])),
  attr_tipo_teclado: L('Tipo', 'tipo', c => firstOf([c.t], [[/\bmecanico\b|\bswitch\b|\boptico[- ]?mecanico\b|\bmagnetico\b|\bhall effect\b/, 'Mecânico'], [/\bmembrana\b|\bsemi[- ]?mecanico\b|\bslim\b/, 'Membrana']])),
  attr_potencia_som: L('Potência', 'potencia', c => band(powerW([c.t, labelled(c.d, 'potencia(?: rms)?') ?? ''], 1, 5000), [[10, 'Até 10 W'], [30, '11 a 30 W'], [100, '31 a 100 W'], [300, '101 a 300 W']], 'Acima de 300 W'), ['Até 10 W', '11 a 30 W', '31 a 100 W', '101 a 300 W', 'Acima de 300 W']),
  attr_canais: L('Canais', 'canais', c => { const m = /(?<![\w.,])([2-9])\.([0-2])(?:\.([0-6]))?\s?(?:canais|ch\b)/i.exec(c.t) ?? /\bcanais\s*[:\-]?\s*([2-9])\.([0-2])(?:\.([0-6]))?/.exec(c.t); return m ? `${m[1]}.${m[2]}${m[3] ? '.' + m[3] : ''}` : null; }, 'numeric'),
  attr_wifi: L('Geração Wi-Fi', 'wifi', wifi, ['Wi-Fi 4', 'Wi-Fi 5', 'Wi-Fi 6', 'Wi-Fi 6E', 'Wi-Fi 7']),
  attr_resolucao_camera: L('Resolução', 'resolucao', c => firstOf([c.t], [[/\b8k\b/, '8K'], [/\b5\.?[37]k\b|\b4k\b|\b2160p\b/, '4K'], [/\b2k\b|\b1440p\b|\b[3-5]\s?mp\b/, '2K'], [/\bfull hd\b|\b1080p\b|\b2\s?mp\b/, 'Full HD'], [/\bhd\b|\b720p\b|\b1\s?mp\b/, 'HD']]), ['HD', 'Full HD', '2K', '4K', '8K']),
  attr_local_camera: L('Uso', 'uso', c => firstOf([c.t], [[/\bexterna\b|\boutdoor\b|\bbullet\b|\bip6[5-7]\b|\bsolar\b/, 'Externa'], [/\binterna\b|\bindoor\b|\bdome\b|\b360\b|\bbaba eletronica\b|\bwi-?fi\b.*\bseguranca\b/, 'Interna'], [/\bacao\b|\bgopro\b|\binsta360\b/, 'Câmera de ação'], [/\bdrone\b/, 'Drone'], [/\bcompacta\b|\bmirrorless\b|\bdslr\b|\breflex\b|\binstantanea\b|\binstax\b/, 'Fotografia']])),
  attr_tipo_cooler: L('Tipo', 'tipo', c => firstOf([c.t], [[/\bwater cooler\b|\bwatercooler\b|\bliquid/, 'Water cooler (água)'], [/\bair cooler\b|\bcooler para processador\b|\bdissipador\b/, 'Air cooler (ar)'], [/\bventoinha\b|\bfan\b|\bfans\b/, 'Ventoinha'], [/\bpasta termica\b|\bthermal pad\b/, 'Pasta térmica']])),
  attr_tamanho_cooler: L('Tamanho', 'tamanho', c => { const m = /(?<![\w.,])(80|90|92|120|140|180|200|240|280|360|420)\s?mm\b/.exec(c.t); return m ? `${m[1]} mm` : null; }, 'numeric'),
  attr_formato_gabinete: L('Formato', 'formato', c => firstOf([c.t], [[/\bfull[- ]?tower\b/, 'Full Tower'], [/\bmid[- ]?tower\b/, 'Mid Tower'], [/\bmini[- ]?tower\b/, 'Mini Tower'], [/\bmini[- ]?itx\b|\bitx\b/, 'Mini-ITX'], [/\bm-?atx\b|\bmicro[- ]?atx\b/, 'Micro-ATX'], [/\batx\b/, 'ATX']])),
  attr_gpu: L('Modelo da GPU', 'gpu', gpu),
  attr_vram: L('Memória de vídeo', 'vram', vram, 'numeric'),
  attr_capacidade_l_fryer: L('Capacidade', 'capacidade', c => band(liters([c.t, labelled(c.d, 'capacidade(?: total)?|volume') ?? ''], 0.5, 40), [[3, 'Até 3 L'], [4.9, '3,1 a 4,9 L'], [6.9, '5 a 6,9 L'], [9.9, '7 a 9,9 L']], '10 L ou mais'), ['Até 3 L', '3,1 a 4,9 L', '5 a 6,9 L', '7 a 9,9 L', '10 L ou mais']),
  attr_capacidade_l_forno: L('Capacidade', 'capacidade', c => band(liters([c.t, labelled(c.d, 'capacidade(?: do forno| total)?|volume') ?? ''], 5, 200), [[20, 'Até 20 L'], [30, '21 a 30 L'], [50, '31 a 50 L'], [80, '51 a 80 L']], 'Acima de 80 L'), ['Até 20 L', '21 a 30 L', '31 a 50 L', '51 a 80 L', 'Acima de 80 L']),
  attr_capacidade_l_panela: L('Capacidade', 'capacidade', c => band(liters([c.t], 0.2, 30), [[1, 'Até 1 L'], [2.5, '1,1 a 2,5 L'], [5, '2,6 a 5 L']], 'Acima de 5 L'), ['Até 1 L', '1,1 a 2,5 L', '2,6 a 5 L', 'Acima de 5 L']),
  attr_bocas: L('Bocas', 'bocas', c => { const m = /\b(\d)\s?bocas\b/.exec(c.t); return m ? `${m[1]} bocas` : null; }, 'numeric'),
  attr_btus: L('Capacidade (BTUs)', 'btus', c => { const v = firstNumber([c.t, labelled(c.d, 'capacidade(?: de refrigeracao)?') ?? ''], String.raw`btus?(?:/h)?`, 5000, 80000); return v ? `${fmt(v)} BTUs` : null; }, 'numeric'),
  attr_tipo_ar: L('Tipo', 'tipo', acType),
  attr_inverter: L('Inverter', 'inverter', c => /\binverter\b/.test(c.t) ? 'Sim' : /\bmecanico\b|\bconvencional\b|\bon[- /]?off\b|\brotativo\b/.test(c.t) ? 'Não' : null, ['Sim', 'Não']),
  attr_ciclo: L('Ciclo', 'ciclo', c => /\bquente\s?(?:e|\/|&)\s?frio\b|\bfrio\s?(?:e|\/)\s?quente\b|\bq\/f\b|\breverso\b/.test(c.t) ? 'Quente e frio' : /\bfrio\b|\bso frio\b/.test(c.t) ? 'Só frio' : null),
  attr_capacidade_l_geladeira: L('Capacidade', 'capacidade', c => band(liters([c.t, labelled(c.d, 'capacidade(?: total| de armazenamento)?|volume(?: interno| total)?') ?? ''], 20, 1500), [[150, 'Até 150 L'], [300, '151 a 300 L'], [400, '301 a 400 L'], [500, '401 a 500 L']], 'Acima de 500 L'), ['Até 150 L', '151 a 300 L', '301 a 400 L', '401 a 500 L', 'Acima de 500 L']),
  attr_portas_geladeira: L('Tipo', 'tipo', c => firstOf([c.t], [[/\bside by side\b/, 'Side by Side'], [/\bfrench door\b/, 'French Door'], [/\bmulti\s?door\b/, 'Multidoor'], [/\binverse\b|\bbottom freezer\b/, 'Inverse'], [/\bduplex\b|\b2 portas\b/, 'Duplex'], [/\bfreezer horizontal\b|\bhorizontal\b/, 'Freezer horizontal'], [/\bfreezer vertical\b/, 'Freezer vertical'], [/\bfrigobar\b/, 'Frigobar'], [/\bcervejeira\b|\badega\b/, 'Cervejeira e adega'], [/\bbebedouro\b|\bpurificador\b/, 'Bebedouro'], [/\b1 porta\b|\buma porta\b/, '1 porta']])),
  attr_frost_free: L('Frost Free', 'frost-free', frostFree, ['Sim', 'Não'], { only: 'Somente frost free' }),
  attr_kg: L('Capacidade', 'capacidade', c => { const v = firstNumber([c.t, labelled(c.d, 'capacidade(?: de lavagem)?') ?? ''], 'kg', 2, 30); return v ? `${fmt(v)} kg` : null; }, 'numeric'),
  attr_tipo_lavadora: L('Tipo', 'tipo', c => firstOf([c.t], [[/\blava e seca\b|\blava & seca\b|\bwashtower\b/, 'Lava e seca'], [/\btanquinho\b|\bsemiautomatica\b/, 'Tanquinho'], [/\bsecadora\b/, 'Secadora'], [/\blavadora\b|\bmaquina de lavar\b/, 'Lavadora']])),
  attr_tamanho_cama: L('Tamanho', 'tamanho', c => firstOf([c.t], BED_SIZES), ['Berço e infantil', 'Solteiro', 'Viúva', 'Casal', 'Queen', 'King', 'Super King']),
  attr_material_textil: L('Material', 'material', c => firstOf([c.t], MATERIALS_TEXTILE)),
  attr_tipo_ventilador: L('Tipo', 'tipo', c => firstOf([c.t], FAN_TYPES)),
  attr_lugares: L('Lugares', 'lugares', c => { const m = /\b(\d)\s?(?:lugares|lugar)\b|\b(\d)\s?cadeiras\b|\bcom (\d) modulos\b/.exec(c.t); const v = m ? Number(m[1] ?? m[2] ?? m[3]) : null; return v ? `${v} ${v === 1 ? 'lugar' : 'lugares'}` : null; }, 'numeric'),
  attr_ml_copo: L('Capacidade', 'capacidade', c => band(liters([c.t, str(c.raw.size)].map(fold), 0.05, 20), [[0.3, 'Até 300 ml'], [0.5, '301 a 500 ml'], [1, '501 ml a 1 L']], 'Acima de 1 L'), ['Até 300 ml', '301 a 500 ml', '501 ml a 1 L', 'Acima de 1 L']),
  attr_tipo_aspirador: L('Tipo', 'tipo', c => firstOf([c.t], [[/\brobo\b/, 'Robô'], [/\bextratora\b|\bvaporizador\b|\bsteam\b|\bvapor\b/, 'Extratora e vapor'], [/\bvertical\b|\b2 em 1\b/, 'Vertical'], [/\bportatil\b|\bde mao\b|\bautomotivo\b/, 'Portátil'], [/\bpo e agua\b|\bagua e po\b|\bwet\b/, 'Pó e água'], [/\baspirador\b/, 'Aspirador'], [/\bmop\b|\brodo\b|\bvassoura\b|\bescova\b|\bbalde\b/, 'Limpeza manual']])),
  attr_va: L('Potência', 'potencia', c => { const v = firstNumber([c.t], 'va', 300, 20000); return band(v, [[600, 'Até 600 VA'], [1000, '601 a 1.000 VA'], [1500, '1.001 a 1.500 VA']], 'Acima de 1.500 VA'); }, ['Até 600 VA', '601 a 1.000 VA', '1.001 a 1.500 VA', 'Acima de 1.500 VA']),
  attr_aparelho: L('Para', 'aparelho', c => firstOf([c.t], APPLIANCE_FOR)),
  // Only a written 5G counts; a title without it (or with 4G/LTE) does not prove the phone lacks 5G.
  attr_5g: L('5G', '5g', c => /\b5g\b/.test(c.t) || /\b5g\b/.test(fold(spec(c, 'rede movel', 'rede', 'conectividade') ?? '')) ? 'Sim' : null, ['Sim'], { only: 'Somente 5G' }),
  attr_plataforma: L('Plataforma', 'plataforma', platforms, 'count', { multi: true }),
  attr_volume_perfume: L('Volume', 'volume', c => { const v = firstNumber([c.t, str(c.raw.size)].map(fold), 'ml', 1, 1000); return band(v, [[30, 'Até 30 ml'], [60, '31 a 60 ml'], [100, '61 a 100 ml']], 'Acima de 100 ml'); }, ['Até 30 ml', '31 a 60 ml', '61 a 100 ml', 'Acima de 100 ml']),
  attr_concentracao: L('Concentração', 'concentracao', concentration),
  attr_tipo_cabelo: L('Tipo de produto', 'tipo', c => firstOf([c.t], HAIR_TYPES)),
  attr_tipo_pele: L('Tipo de produto', 'tipo', c => firstOf([c.t], SKIN_TYPES)),
  attr_fps: L('FPS', 'fps', c => { const m = /\b(?:fps|spf)\s?(\d{2,3})\b|(?<![\w.,])(\d{2,3})\s?(?:fps|spf)\b/.exec(c.t); const v = m ? Number(m[1] ?? m[2]) : null; return v && v >= 6 && v <= 100 ? band(v, [[30, 'FPS até 30'], [50, 'FPS 31 a 50']], 'FPS acima de 50') : null; }, ['FPS até 30', 'FPS 31 a 50', 'FPS acima de 50']),
  attr_tipo_suplemento: L('Tipo', 'tipo', c => firstOf([c.t], SUPPLEMENTS)),
  attr_peso_suplemento: L('Peso', 'peso', c => { const kg = firstNumber([c.t], 'kg', 0.1, 10); const g = kg !== null ? kg * 1000 : firstNumber([c.t], 'g', 20, 10000); return band(g, [[300, 'Até 300 g'], [600, '301 a 600 g'], [1000, '601 g a 1 kg']], 'Acima de 1 kg'); }, ['Até 300 g', '301 a 600 g', '601 g a 1 kg', 'Acima de 1 kg']),
  attr_tipo_desodorante: L('Tipo', 'tipo', c => firstOf([c.t], [[/\baerosol\b|\baerossol\b/, 'Aerosol'], [/\broll[- ]?on\b/, 'Roll-on'], [/\bstick\b|\bbarra\b/, 'Stick'], [/\bcreme\b/, 'Creme'], [/\bspray\b/, 'Spray']])),
  attr_faixa_etaria: L('Faixa etária', 'idade', ageRange, ['0 a 2 anos', '3 a 4 anos', '5 a 7 anos', '8 a 11 anos', '12 a 17 anos', '18+ anos']),
  attr_pecas: L('Número de peças', 'pecas', pieces, ['Até 100 peças', '101 a 300 peças', '301 a 500 peças', '501 a 1.000 peças', '1.001 a 2.000 peças', 'Mais de 2.000 peças']),
  attr_franquia: L('Franquia ou tema', 'tema', franchise),
  attr_alimentacao_ferramenta: L('Alimentação', 'alimentacao', toolPower),
  attr_tensao_ferramenta: L('Tensão', 'tensao', toolVolt, 'count'),
  attr_potencia_ferramenta: L('Potência', 'potencia', c => band(powerW([c.t], 50, 10000), [[500, 'Até 500 W'], [1000, '501 a 1.000 W'], [2000, '1.001 a 2.000 W']], 'Acima de 2.000 W'), ['Até 500 W', '501 a 1.000 W', '1.001 a 2.000 W', 'Acima de 2.000 W']),
  attr_peso_volume: L('Peso ou volume', 'peso', c => { const kg = firstNumber([c.t], 'kg', 0.05, 50); const g = kg !== null ? kg * 1000 : firstNumber([c.t], 'g|gr|gramas', 5, 50000); const l = liters([c.t], 0.05, 50); const v = g ?? (l !== null ? l * 1000 : null); return band(v, [[250, 'Até 250 g/ml'], [500, '251 a 500 g/ml'], [1000, '501 g/ml a 1 kg/L']], 'Acima de 1 kg/L'); }, ['Até 250 g/ml', '251 a 500 g/ml', '501 g/ml a 1 kg/L', 'Acima de 1 kg/L']),
  attr_tipo_alimento: L('Tipo', 'tipo', c => firstOf([c.t], FOOD_TYPES)),
  attr_assunto: L('Assunto', 'assunto', c => firstOf([c.t, fold(str(c.raw.category_path) + ' ' + str(c.raw.merchant_category))], BOOK_SUBJECTS)),
  attr_moto: L('Moto compatível', 'moto', c => firstOf([c.t], MOTO_MODELS)),
} satisfies Record<string, Def>;
export type AttributeKey = keyof typeof ATTRIBUTE_DEFS;
const DEFS: Record<AttributeKey, Def> = ATTRIBUTE_DEFS;
export const ATTRIBUTE_KEYS = Object.keys(ATTRIBUTE_DEFS) as AttributeKey[];
export const attributeDef = (key: AttributeKey) => DEFS[key];
export const attributeBySlug = (keys: AttributeKey[], slug: string) => keys.find(key => DEFS[key].slug === slug) ?? null;

/** Measures of one item (screen, BTUs, capacity, weight, power): a kit of several items has no single value. */
export const MEASURE_KEYS: ReadonlySet<AttributeKey> = new Set<AttributeKey>([
  'attr_tela_tv', 'attr_tela_monitor', 'attr_tela_notebook', 'attr_tela_celular', 'attr_tela_tablet', 'attr_caixa_relogio', 'attr_hz', 'attr_ram', 'attr_armazenamento',
  'attr_capacidade_gb', 'attr_capacidade_ram', 'attr_vram', 'attr_potencia_fonte', 'attr_potencia_som', 'attr_canais', 'attr_capacidade_l_fryer', 'attr_capacidade_l_forno',
  'attr_capacidade_l_panela', 'attr_bocas', 'attr_btus', 'attr_capacidade_l_geladeira', 'attr_kg', 'attr_lugares', 'attr_ml_copo', 'attr_va', 'attr_volume_perfume', 'attr_fps', 'attr_peso_suplemento',
  'attr_pecas', 'attr_potencia_ferramenta', 'attr_peso_volume',
]);
const KIT_NOUNS = String.raw`(?:unidades?|un|pecas? iguais|pares|tvs?|smart tvs?|televisor(?:es)?|ar(?:es)?[- ]condicionados?|aparelhos?|geladeiras?|refrigeradores?|celulares?|smartphones?|iphones?|notebooks?|monitores?|garrafas?|copos?|canecas?|latas?|pacotes?|frascos?|potes?|caixas?|perfumes?|sabonetes?|shampoos?|cremes?|desodorantes?|ssds?|pen ?drives?|cartoes?|hds?|ventiladores?|panelas?|lampadas?|unid)`;
const KIT_PATTERNS = [
  /\b(?:kit|combo|pack)\b|\b(?:jogo|conjunto) (?:de|com) ([2-9]|[1-9]\d)\b|\bleve ([2-9])\b/,
  new RegExp(String.raw`(?<![\w.,'’])([2-9]|[1-9]\d)\s?(?:x\s)?${KIT_NOUNS}\b(?! ou\b)`),
  // "2x Smart TV ..." at the start of the title; "Ventus 2X OC" or "4x Baterias" inside a name are not kits.
  /^([2-9]|[1-9]\d)\s?x\s+[a-z]/,
];
/** Single products whose name says kit/jogo/pares (tool sets, memory games, "com Kit SNMP" accessories). */
const NOT_KIT = /\b(?:kit|jogo|conjunto) (?:de )?(?:chaves|ferramentas|brocas|bits|soquetes|pecas|montar|construcao|blocos)\b|\bjogo (?:americano|de tabuleiro|da memoria|de cartas)\b|\bjogos? (?:ps\d|xbox|nintendo|switch|pc)\b|\bcom kit\b/;
const PLUS_PRODUCT = /^(?:\d+\s?x?\s)?(?:(?:samsung |lg |philco |tcl )?(?:smart )?tv|televisor|geladeira|refrigerador|freezer|micro-?ondas|ar[- ]condicionado|lavadora|lava e seca|celular|smartphone|notebook|monitor|soundbar|caixas? (?:de )?som|air ?fryer|fritadeira|cooktop|fogao|forno|perfume|protetor solar)\b/;
/**
 * A title that sells two or more items (Kit 2 TVs, Combo geladeira + micro-ondas, 6 copos, 2x ...). Memory kits that state their
 * total (16GB 2x8GB) are one product with one capacity, so they do not count.
 */
export function isKit(title: unknown) {
  const t = fold(decodeEntities(str(title)));
  if (!t) return false;
  const ramKit = /\(?\b\d\s?x\s?\d{1,2}\s?gb\b\)?/.test(t);
  const plus = /\s\+\s(.+)$/.exec(t);
  // "TV 55 + TV 32", "Geladeira + Micro-ondas": the part after "+" names another product ("Fryer + de 3.8L" or "60W + 60W" do not).
  if (plus && PLUS_PRODUCT.test(plus[1]!)) return true;
  if (ramKit || NOT_KIT.test(t)) return false;
  return KIT_PATTERNS.some(pattern => pattern.test(t));
}

// ---------- which attributes each type uses ----------
const FASHION: AttributeKey[] = ['attr_genero', 'attr_tamanho', 'attr_cor'];
const SPORT: AttributeKey[] = ['attr_modalidade', 'attr_genero', 'attr_tamanho'];
const TOYS: AttributeKey[] = ['attr_faixa_etaria', 'attr_pecas', 'attr_franquia'];
const T = (department: string, types: string[], keys: AttributeKey[]) => types.map(type => [departmentTypeValue(department, type), keys] as const);
const FASHION_TYPES = ['Acessórios de moda', 'Blusas', 'Bodies', 'Bolsas', 'Bonés e chapéus', 'Botas', 'Calças', 'Camisas', 'Camisetas', 'Carteiras', 'Chinelos e sandálias', 'Cintos', 'Conjuntos e agasalhos', 'Jaquetas', 'Macacões', 'Malas de viagem', 'Meias', 'Mochilas', 'Moda íntima', 'Moda praia', 'Moletons', 'Óculos', 'Pijamas', 'Regatas', 'Sapatos', 'Shorts e bermudas', 'Tops e sutiãs', 'Vestidos e saias'];
const SPORT_TYPES = ['Acessórios de moda', 'Bicicletas e acessórios', 'Bolas', 'Conjuntos e agasalhos', 'Futebol e esportes coletivos', 'Lutas', 'Mochilas', 'Musculação e fitness', 'Natação', 'Proteção esportiva', 'Raquetes e acessórios', 'Troféus e medalhas'];
export const TYPE_ATTRIBUTES: Readonly<Record<string, AttributeKey[]>> = Object.fromEntries([
  ...T('Moda', FASHION_TYPES, FASHION), ...T('Moda', ['Tênis'], [...FASHION, 'attr_modalidade']), ...T('Moda', ['Chuteiras'], [...FASHION, 'attr_campo']),
  ...T('Esportes', SPORT_TYPES, SPORT), ...T('Esportes', ['Tênis'], [...SPORT, 'attr_cor']),
  ...T('Eletrônicos', ['Televisores'], ['attr_tela_tv', 'attr_resolucao_tv', 'attr_painel_tv', 'attr_smart_tv']),
  ...T('Eletrônicos', ['Monitores'], ['attr_tela_monitor', 'attr_hz', 'attr_resolucao_monitor', 'attr_painel_monitor']),
  ...T('Eletrônicos', ['Notebooks'], ['attr_processador', 'attr_ram', 'attr_armazenamento', 'attr_tela_notebook']),
  ...T('Eletrônicos', ['Computadores'], ['attr_processador', 'attr_ram', 'attr_armazenamento', 'attr_gpu']),
  ...T('Eletrônicos', ['Tablets'], ['attr_armazenamento', 'attr_ram', 'attr_tela_tablet', 'attr_5g']),
  ...T('Eletrônicos', ['SSDs'], ['attr_capacidade_gb', 'attr_interface_ssd']), ...T('Eletrônicos', ['HDs e armazenamento', 'Pen drives e cartões de memória'], ['attr_capacidade_gb']),
  ...T('Eletrônicos', ['Memórias RAM'], ['attr_capacidade_ram', 'attr_ddr']), ...T('Eletrônicos', ['Processadores'], ['attr_linha_cpu', 'attr_socket']), ...T('Eletrônicos', ['Placas-mãe'], ['attr_socket', 'attr_ddr', 'attr_formato_gabinete']),
  ...T('Eletrônicos', ['Fontes de alimentação'], ['attr_potencia_fonte', 'attr_80plus']), ...T('Eletrônicos', ['Gabinetes'], ['attr_formato_gabinete']),
  ...T('Eletrônicos', ['Fones de ouvido'], ['attr_conexao_audio', 'attr_tipo_fone']), ...T('Games', ['Fones de ouvido'], ['attr_conexao_audio', 'attr_tipo_fone', 'attr_plataforma']),
  ...T('Eletrônicos', ['Caixas de som'], ['attr_conexao_audio', 'attr_potencia_som']), ...T('Eletrônicos', ['Soundbars'], ['attr_canais', 'attr_potencia_som']), ...T('Casa', ['Soundbars'], ['attr_canais', 'attr_potencia_som']),
  ...T('Eletrônicos', ['Microfones'], ['attr_conexao_audio']), ...T('Eletrônicos', ['Mouses'], ['attr_conexao_periferico']), ...T('Eletrônicos', ['Teclados'], ['attr_tipo_teclado', 'attr_conexao_periferico']),
  ...T('Eletrônicos', ['Roteadores Wi-Fi'], ['attr_wifi']), ...T('Eletrônicos', ['Câmeras e drones'], ['attr_resolucao_camera', 'attr_local_camera']), ...T('Eletrônicos', ['Webcams', 'Projetores'], ['attr_resolucao_camera']),
  ...T('Eletrônicos', ['Coolers e ventoinhas'], ['attr_tipo_cooler', 'attr_tamanho_cooler']), ...T('Eletrônicos', ['Placas de vídeo'], ['attr_gpu', 'attr_vram']), ...T('Games', ['Placas de vídeo'], ['attr_gpu', 'attr_vram']),
  ...T('Eletrônicos', ['Nobreaks e estabilizadores'], ['attr_va']), ...T('Casa', ['Nobreaks e estabilizadores'], ['attr_va']), ...T('Eletrônicos', ['Smartwatches'], ['attr_conexao_relogio', 'attr_caixa_relogio']),
  ...T('Casa', ['Air fryers'], ['attr_capacidade_l_fryer', 'attr_voltagem']), ...T('Casa', ['Fogões, fornos e cooktops'], ['attr_capacidade_l_forno', 'attr_bocas', 'attr_voltagem']), ...T('Casa', ['Micro-ondas'], ['attr_capacidade_l_forno', 'attr_voltagem']),
  ...T('Casa', ['Panelas e frigideiras'], ['attr_capacidade_l_panela', 'attr_voltagem']), ...T('Casa', ['Ar-condicionado'], ['attr_btus', 'attr_tipo_ar', 'attr_inverter', 'attr_ciclo', 'attr_voltagem']),
  ...T('Casa', ['Geladeiras e freezers'], ['attr_capacidade_l_geladeira', 'attr_portas_geladeira', 'attr_frost_free', 'attr_voltagem']), ...T('Casa', ['Máquinas de lavar'], ['attr_kg', 'attr_tipo_lavadora', 'attr_voltagem']),
  ...T('Casa', ['Cama, mesa e banho'], ['attr_tamanho_cama', 'attr_material_textil']), ...T('Casa', ['Camas e colchões'], ['attr_tamanho_cama']), ...T('Casa', ['Ventiladores'], ['attr_tipo_ventilador', 'attr_voltagem']),
  ...T('Casa', ['Sofás'], ['attr_lugares']), ...T('Casa', ['Mesas'], ['attr_lugares']), ...T('Casa', ['Copos, canecas e garrafas'], ['attr_ml_copo', 'attr_cor']), ...T('Casa', ['Aspiradores e limpeza'], ['attr_tipo_aspirador', 'attr_voltagem']),
  ...T('Casa', ['Cafeteiras', 'Liquidificadores e processadores', 'Iluminação'], ['attr_voltagem']), ...T('Casa', ['Peças de reposição'], ['attr_aparelho']),
  ...T('Celulares', ['Celulares'], ['attr_armazenamento', 'attr_ram', 'attr_5g', 'attr_tela_celular']), ...T('Celulares', ['Smartwatches'], ['attr_conexao_relogio', 'attr_caixa_relogio']),
  ...T('Games', ['Jogos', 'Consoles', 'Controles e volantes', 'Acessórios para games'], ['attr_plataforma']),
  ...T('Beleza', ['Perfumes'], ['attr_genero', 'attr_volume_perfume', 'attr_concentracao']), ...T('Beleza', ['Cabelos'], ['attr_tipo_cabelo']), ...T('Beleza', ['Cuidados com a pele'], ['attr_tipo_pele', 'attr_fps']),
  ...T('Beleza', ['Suplementos'], ['attr_tipo_suplemento', 'attr_peso_suplemento']), ...T('Beleza', ['Desodorantes'], ['attr_tipo_desodorante', 'attr_genero']),
  ...T('Brinquedos', ['Blocos de montar', 'Bonecas', 'Bonecos e colecionáveis', 'Brinquedos', 'Carrinhos e veículos', 'Jogos de tabuleiro e quebra-cabeças', 'Pelúcias'], TOYS), ...T('Games', ['Bonecos e colecionáveis'], ['attr_franquia']),
  ...T('Ferramentas e Construção', ['Ferramentas', 'Construção e reforma'], ['attr_alimentacao_ferramenta', 'attr_tensao_ferramenta', 'attr_potencia_ferramenta']),
  ...T('Alimentos e Bebidas', ['Alimentos'], ['attr_peso_volume', 'attr_tipo_alimento']), ...T('Livros e Papelaria', ['Livros'], ['attr_assunto']),
  ...T('Automotivo', ['Peças e acessórios para moto'], ['attr_moto']),
]);
export const typeAttributeKeys = (department: string | null | undefined, type: string | null | undefined): AttributeKey[] =>
  department && type ? TYPE_ATTRIBUTES[departmentTypeValue(department, type)] ?? [] : [];
export const hasGroupAttributes = (keys: AttributeKey[]) => keys.some(key => DEFS[key].group);

function specOf(value: unknown) {
  const out: Record<string, string> = {};
  if (Array.isArray(value)) for (const item of value) {
    if (item && typeof item === 'object') { const name = fold(str((item as { name?: unknown }).name)); const v = str((item as { value?: unknown }).value); if (name && v && !out[name]) out[name] = v; }
  }
  return out;
}
/** Index fields for one record: every attribute of its type (null when not found), the list of found keys and the rules version. */
export function attributeFields(input: AttributeInput, department: string, type: string): Record<string, unknown> {
  const keys = typeAttributeKeys(department, type);
  const fields: Record<string, unknown> = { attributes_version: ATTRIBUTES_VERSION, attr_present: [] as string[] };
  if (!keys.length) return fields;
  const ctx: Ctx = { t: fold(decodeEntities(str(input.grouped_title) || str(input.title))), d: cleanDescription(input.description), spec: { ...specOf(input.spec_attributes), ...specOf(input.attributes) }, raw: input, dept: department, type };
  if (str(input.grouped_title) && str(input.title) && str(input.grouped_title) !== str(input.title)) ctx.t = fold(decodeEntities(str(input.title)));
  const present: string[] = [];
  // Kits (two or more items) keep their non-measure filters but carry no single screen, BTU or capacity value.
  const kit = isKit(input.grouped_title || input.title);
  fields['attr_kit'] = kit;
  for (const key of keys) {
    let value: Value = null;
    try { value = kit && MEASURE_KEYS.has(key) ? null : DEFS[key].read(ctx); } catch { value = null; }
    if (Array.isArray(value) && !value.length) value = null;
    fields[key] = value;
    if (value !== null) present.push(key);
  }
  fields['attr_present'] = present;
  // Listings count store product groups: the healer gives every variant the values of the whole group.
  if (typeof input.group_key === 'string' && input.group_key && !input.group_key.startsWith('single:') && input.group_key !== input.objectID) fields['attr_group_pending'] = true;
  return fields;
}

// ---------- listing helpers ----------
export const attributeValueSlug = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\+/g, ' mais').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const numericOf = (value: string) => { const m = /(\d+(?:[.,]\d+)?)/.exec(value.replace(/\.(?=\d{3}\b)/g, '')); if (!m) return Number.POSITIVE_INFINITY; const v = Number(m[1]!.replace(',', '.')); return / tb\b/i.test(value) ? v * 1024 : v; };
/** Options in natural order: fixed lists keep their sequence, numeric values ascend, the rest follow their counts. */
export function sortAttributeValues<T extends { value: string; count: number }>(key: AttributeKey, values: T[]) {
  const order = DEFS[key].order;
  const list = [...values];
  if (order === 'numeric') return list.sort((a, b) => numericOf(a.value) - numericOf(b.value) || a.value.localeCompare(b.value, 'pt-BR'));
  if (Array.isArray(order)) {
    const rank = (v: string) => { const i = (order as readonly string[]).indexOf(v); return i < 0 ? order.length + (Number.isFinite(numericOf(v)) ? numericOf(v) : 1000) : i; };
    return list.sort((a, b) => rank(a.value) - rank(b.value) || numericOf(a.value) - numericOf(b.value) || a.value.localeCompare(b.value, 'pt-BR'));
  }
  return list.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'pt-BR'));
}
/** `atributos` URL parameter: "slug.valor-slug" pairs separated by commas. */
export function parseAttributeParam(value: string | undefined, keys: AttributeKey[]) {
  const out: Partial<Record<AttributeKey, string[]>> = {};
  if (!value) return out;
  for (const part of value.split(',')) {
    const [slug, valueSlug] = part.split('.');
    const key = slug ? attributeBySlug(keys, slug) : null;
    if (!key || !valueSlug) continue;
    const list = out[key] ?? (out[key] = []);
    if (!list.includes(valueSlug)) list.push(valueSlug);
  }
  return out;
}
export function formatAttributeParam(selection: Partial<Record<AttributeKey, string[]>>) {
  const parts: string[] = [];
  for (const key of ATTRIBUTE_KEYS) for (const slug of selection[key] ?? []) parts.push(`${DEFS[key].slug}.${slug}`);
  return parts.length ? parts.join(',') : undefined;
}
/** Group-level values: every record of a store product group carries the values of all its variants. */
export function groupUnion(values: Array<unknown>, key: AttributeKey = 'attr_tamanho') {
  const all = uniq(values.flatMap(v => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : typeof v === 'string' ? [v] : []));
  return sortAttributeValues(key, all.map(value => ({ value, count: 0 }))).map(v => v.value);
}
/**
 * Applies group unions to per-record attribute fields: a value found on any variant is filterable on every
 * variant, so the count after grouping equals the products a tick returns.
 */
export function mergeGroupAttributes<T extends Record<string, unknown>>(records: Array<{ group: string; keys: AttributeKey[]; fields: T }>) {
  const union = new Map<string, Map<AttributeKey, unknown[]>>();
  for (const { group, keys, fields } of records) {
    const byKey = union.get(group) ?? new Map<AttributeKey, unknown[]>();
    for (const key of keys) if (fields[key] != null) byKey.set(key, [...(byKey.get(key) ?? []), fields[key]]);
    union.set(group, byKey);
  }
  return records.map(({ group, keys, fields }) => {
    const byKey = union.get(group)!;
    const out: Record<string, unknown> = { ...fields, attr_group_pending: false };
    const present: string[] = [];
    for (const key of keys) {
      const values = groupUnion(byKey.get(key) ?? [], key);
      out[key] = values.length === 0 ? null : values.length === 1 && !DEFS[key].multi ? values[0] : values;
      if (values.length) present.push(key);
    }
    out['attr_present'] = present;
    return out as T & { attr_group_pending: false; attr_present: string[] };
  });
}
