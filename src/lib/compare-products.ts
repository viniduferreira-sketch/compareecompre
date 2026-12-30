/**
 * Side-by-side comparator rules (pure, shared by cards, the product page, the bottom bar and /comparar).
 * Types and characteristics are read only from the store's title and description; a characteristic that is
 * not written there stays null (shown as "—"), never inferred.
 */
export type CompareTypeId = 'celulares' | 'notebooks' | 'tvs' | 'ar-condicionado' | 'geladeiras' | 'lavadoras' | 'micro-ondas' | 'air-fryers';
type CompareGroup = 'device' | 'tv' | 'appliance';

export const COMPARE_LIMIT = 3;

/** Text for matching: accents removed, case preserved (efficiency letters must be capitals). */
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&#x?[0-9a-f]+;|&[a-z]+;/gi, ' ');

/** Brand names some stores put before the product word ("LG Micro-ondas ...", "Samsung Smart TV ..."). */
const BRAND = '(?:(?:lg|samsung|apple|motorola|xiaomi|realme|brastemp|consul|electrolux|philco|midea|mondial|britania|panasonic|tcl|philips|aoc|sony|aiwa|gree|elgin|fujitsu|daikin|springer|hisense|cce|jvc|multilaser|positivo|acer|asus|lenovo|dell|hp|arno|oster|walita|cadence|nutribullet|brinox|toshiba|semp|lenoxx|agratto|komeco|carrier|esmaltec|continental|suggar|gallant|black\\s?\\+?\\s?decker|polishop)\\s+)?';
const starts = (body: string) => new RegExp(`^${BRAND}(?:${body})`, 'i');

/** Title must start with the product word, so parts and accessories ("Placa ... Geladeira", "Capa para iPhone") never qualify. */
export const COMPARE_TYPES: Record<CompareTypeId, { label: string; group: CompareGroup; starts: RegExp; exclude?: RegExp }> = {
  celulares: { label: 'Celulares', group: 'device',
    starts: starts(String.raw`(?:(?:apple|samsung|motorola|xiaomi|realme)\s+)?(?:smartphones?|celular(?:es)?|iphone\s?\d|galaxy\s+(?:[asmz]\d|z\s+(?:flip|fold)|(?:flip|fold)\s?\d)|moto\s+[eg]\d|motorola\s+(?:edge|razr)|redmi\s+(?:note\s+)?\d|poco\s+[a-z]\d)`) },
  notebooks: { label: 'Notebooks', group: 'device', starts: starts(String.raw`(?:apple\s+)?(?:notebooks?|laptops?|macbook|chromebook|ultrabook)\b`) },
  tvs: { label: 'TVs', group: 'tv', starts: starts(String.raw`(?:smart\s+)?(?:tv|televisor|televisao)\b`), exclude: /\b(?:tv\s?box|tv\s?stick|suporte|controle remoto|antena|conversor|receptor)\b/i },
  'ar-condicionado': { label: 'Ar-condicionado', group: 'appliance', starts: starts(String.raw`ar[-\s]condicionado\b`) },
  geladeiras: { label: 'Geladeiras', group: 'appliance', starts: starts(String.raw`(?:geladeiras?|refrigerador(?:es)?)\b`) },
  lavadoras: { label: 'Máquinas de lavar roupa', group: 'appliance',
    starts: starts(String.raw`(?:lavadoras?|maquinas?\s+de\s+lavar|lava\s+e\s+seca|lava\s?&\s?seca)\b`), exclude: /\b(?:pressao|lava\s?jato|loucas?)\b/i },
  'micro-ondas': { label: 'Micro-ondas', group: 'appliance', starts: starts(String.raw`(?:forno\s+(?:de\s+)?)?micro[-\s]?ondas\b`) },
  'air-fryers': { label: 'Air fryers', group: 'appliance', starts: starts(String.raw`(?:air\s?fryer|fritadeira\b.*\b(?:air\s?fryer|sem\s+oleo))`) },
};

export function compareTypeOf(title: string | null | undefined): CompareTypeId | null {
  const text = plain(title ?? '').trim();
  for (const [id, type] of Object.entries(COMPARE_TYPES) as Array<[CompareTypeId, (typeof COMPARE_TYPES)[CompareTypeId]]>) {
    if (type.starts.test(text) && !type.exclude?.test(text)) return id;
  }
  return null;
}

const MEASURE = /^\d+(?:[.,]\d+)?(?:GB|TB|MB|MP|MAH|W|WH|V|HZ|L|LTS|KG|BTUS?|MM|CM|POL|PSI|RPM|K|P|G)$/;
/** Manufacturer codes: long letter+digit tokens of the title plus structured model attributes (Código do fabricante, Modelo). */
export function manufacturerCodes(title: string, extra: Array<string | null | undefined> = []) {
  const codes = new Set<string>();
  const add = (token: string) => {
    const code = token.toUpperCase().replace(/[-_./]/g, '');
    if (code.length >= 6 && /\d/.test(code) && /[A-Z]/.test(code) && !MEASURE.test(code)) codes.add(code);
  };
  for (const token of plain(title).split(/[\s,|()[\]]+/)) add(token);
  for (const value of extra) if (value) for (const token of plain(value).split(/[\s,|()[\]]+/)) add(token);
  return [...codes];
}

export function voltagesOf(text: string) {
  const found = new Set<string>();
  const t = plain(text);
  if (/\bbivolt\b/i.test(t)) found.add('Bivolt');
  for (const match of t.matchAll(/(?<![\w.,])(110|127|220)\s?v(?:olts?)?\b/gi)) found.add(`${match[1]}V`);
  return [...found];
}

/** Title words without voltage, so "... 1550 W - 127V" and "... 1550W - 220V" read as the same product. */
const modelWords = (title: string) => new Set(plain(title).toLowerCase()
  .replace(/(?<![\w.,])(?:110|127|220)\s?v(?:olts?)?\b|\bbivolt\b/g, ' ')
  .replace(/(\d)\s+(w|l|kg|gb|tb|mah)\b/g, '$1$2')
  .split(/[^a-z0-9]+/).filter(Boolean));

export type CompareIdentity = { id: string; title: string; type: CompareTypeId | null; codes: string[] };

const nearCode = (a: string, b: string) => {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (long.length - short.length > 2) return false;
  // Voltage variants usually change only the last one or two characters (GC-B48FPLA1 / GC-B48FPLA2, MS3032DC / MS3032DCA).
  for (let cut = 0; cut <= 2; cut++) {
    const stem = short.slice(0, short.length - cut);
    if (stem.length >= 6 && long.startsWith(stem) && long.length - stem.length <= 2) return true;
  }
  return false;
};

/** Same model: the same manufacturer code, or a voltage variant of it (different voltages and a near code or identical title words). */
export function sameModel(a: CompareIdentity, b: CompareIdentity) {
  if (a.id === b.id) return true;
  if (a.codes.some(code => b.codes.includes(code))) return true;
  const va = voltagesOf(a.title), vb = voltagesOf(b.title);
  const differentVoltage = va.length > 0 && vb.length > 0 && !va.some(v => vb.includes(v));
  if (!differentVoltage) return false;
  if (a.codes.some(x => b.codes.some(y => nearCode(x, y)))) return true;
  const wa = modelWords(a.title), wb = modelWords(b.title);
  const codeWords = new Set([...a.codes, ...b.codes].map(code => code.toLowerCase()));
  const strip = (words: Set<string>) => [...words].filter(word => !codeWords.has(word)).sort().join(' ');
  return wa.size > 2 && strip(wa) === strip(wb);
}

export type CompareBlock = 'full' | 'type' | 'model' | 'unsupported';
export const COMPARE_BLOCK_MESSAGES: Record<CompareBlock, string> = {
  full: `Você já escolheu ${COMPARE_LIMIT} produtos. Remova um para adicionar outro.`,
  type: 'Só é possível comparar produtos do mesmo tipo.',
  model: 'Este é o mesmo modelo de um produto já escolhido (mesmo código do fabricante, em outra tensão).',
  unsupported: 'Este produto não faz parte do comparador.',
};

/** Why a product cannot join the current selection, or null when it can (or is already in it). */
export function compareBlockReason(selected: CompareIdentity[], candidate: CompareIdentity): CompareBlock | null {
  if (!candidate.type) return 'unsupported';
  if (selected.some(item => item.id === candidate.id)) return null;
  if (selected.length >= COMPARE_LIMIT) return 'full';
  if (selected.some(item => item.type !== candidate.type)) return 'type';
  if (selected.some(item => sameModel(item, candidate))) return 'model';
  return null;
}

/** For a shared link: keeps the first product's type, drops other types and repeated models, at most three. */
export function comparableSelection<T extends CompareIdentity>(items: T[]) {
  const kept: T[] = [];
  const skipped: Array<{ item: T; reason: CompareBlock }> = [];
  for (const item of items) {
    const reason = compareBlockReason(kept, item);
    if (reason) skipped.push({ item, reason });
    else if (!kept.some(k => k.id === item.id)) kept.push(item);
  }
  return { kept, skipped };
}

export function parseCompareIds(value: unknown) {
  if (typeof value !== 'string') return [];
  return [...new Set(value.split(',').map(id => id.trim()).filter(id => /^[\w.-]{3,130}$/.test(id)))].slice(0, COMPARE_LIMIT);
}

// ---------- Characteristics read from the title and the store description ----------
const num = (value: string) => value.replace(',', '.');
const br = (value: string) => value.replace('.', ',');
function firstMatch(texts: string[], pattern: RegExp, pick: (match: RegExpMatchArray) => string | null) {
  for (const text of texts) {
    for (const match of text.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g'))) {
      const value = pick(match);
      if (value) return value;
    }
  }
  return null;
}
const SCREEN = /(?<![\w.,])(\d{1,3}(?:[.,]\d{1,2})?)\s?(?:"|”|''|polegadas?\b|pol\b)/i;
function screenSize(texts: string[], min: number, max: number) {
  return firstMatch(texts, SCREEN, m => { const n = Number(num(m[1]!)); return n >= min && n <= max ? br(m[1]!) : null; });
}
const capitalizeChip = (value: string) => value.split(/\s+/).map(word => /\d/.test(word) ? (/^i[3579]/i.test(word) ? 'i' + word.slice(1).toUpperCase() : word.toUpperCase())
  : /^(amd|apu)$/i.test(word) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');
const PROCESSORS = [
  /\b(?:intel\s+)?core\s+ultra\s+\d(?:\s+\d{3}[a-z]{0,2})?\b/i, /\b(?:intel\s+)?core\s+i[3579](?:[-\s]\d{4,5}[a-z]{0,2})?\b/i,
  /\bintel\s+core\s+\d(?:\s+\d{3}[a-z]{0,2})?\b/i, /\b(?:amd\s+)?ryzen\s+(?:ai\s+)?[3579](?:\s+(?:pro\s+)?\d{3,4}[a-z]{0,2})?\b/i,
  /\b(?:apple\s+|chip\s+)m[1-5](?:\s+(?:pro|max|ultra))?\b/i, /\bsnapdragon\s+x(?:\s+(?:elite|plus))?\b/i,
  /\bsnapdragon\s+\d[a-z]?\s+gen\s+\d\b/i, /\bsnapdragon\s+\d{3,4}[a-z+]{0,2}(?:\s+gen\s+\d)?\b/i, /\bdimensity\s+\d{3,4}[a-z+]{0,3}\b/i,
  /\bhelio\s+[a-z]\d{2,3}\b/i, /\bexynos\s+\d{3,4}\b/i, /\b(?:chip\s+)?a1\d\s+(?:pro|bionic)\b/i, /\bchip\s+a1\d\b/i, /\ba1\d(?=,?\s+(?:um\s+)?chip\b)/i, /\btensor\s+g\d\b/i,
  /\b(?:intel\s+)?celeron\s+[a-z]?\d{3,4}[a-z]?\b/i, /\b(?:intel\s+)?pentium\s+(?:silver\s+|gold\s+)?[a-z]?\d{3,4}[a-z]?\b/i, /\bunisoc\s+[a-z]?\d{3,4}\b/i,
];
/** Descriptions often cite older chips ("duas gerações à frente do A16 Bionic do iPhone 15"); those mentions are not this product's processor. */
const CITED_BEFORE = /(?:frente\s+d[oa]|que\s+[oa]|comparad[oa]\s+(?:ao|a|com)|em\s+relacao\s+(?:ao|a)|antecessor(?:a)?|geracao\s+anterior|substitui\s+[oa])\s*$/i;
const CITED_AFTER = /^\s*(?:d[oa]\s+(?:iphone|galaxy|modelo|geracao)|anterior)/i;
function processor(texts: string[]) {
  for (const text of texts) {
    let best: { index: number; value: string } | null = null;
    for (const pattern of PROCESSORS) {
      for (const m of text.matchAll(new RegExp(pattern.source, 'gi'))) {
        const index = m.index ?? 0;
        if (CITED_BEFORE.test(text.slice(Math.max(0, index - 40), index)) || CITED_AFTER.test(text.slice(index + m[0].length, index + m[0].length + 30))) continue;
        if (!best || index < best.index) best = { index, value: capitalizeChip(m[0].replace(/^chip\s+/i, '').trim()) };
        break;
      }
    }
    if (best) return best.value;
  }
  return null;
}
const unitGB = (n: string, unit: string) => `${n}${unit.toUpperCase()}`;
function ram(texts: string[], type: CompareTypeId) {
  return firstMatch(texts, /(?<![\w.,])(\d{1,3})\s?gb\s?(?:de\s+)?(?:memoria\s+)?ram\b|\bram\s?(?:de\s+)?(\d{1,3})\s?gb\b/i, m => unitGB(m[1] ?? m[2]!, 'GB'))
    ?? (type === 'celulares' ? firstMatch(texts, /(?<![\w.,])(\d{1,2})\s?(?:gb)?\s?\+\s?(\d{2,4})\s?(?:gb)?\b/i, m => Number(m[1]) <= 24 && Number(m[2]) >= 32 ? unitGB(m[1]!, 'GB') : null) : null);
}
function storage(texts: string[], type: CompareTypeId) {
  const labelled = firstMatch(texts, /\b(?:ssd|hdd?|emmc|ufs|armazenamento(?:\s+interno)?|memoria\s+interna)\s*(?:de\s+)?(\d{1,4})\s?(gb|tb)\b|(?<![\w.,])(\d{1,4})\s?(gb|tb)\s?(?:de\s+)?(?:ssd|hdd?|emmc|armazenamento|interno|de\s+memoria\s+interna)\b/i,
    m => unitGB(m[1] ?? m[3]!, m[2] ?? m[4]!));
  if (labelled || type !== 'celulares') return labelled;
  const plus = firstMatch(texts, /(?<![\w.,])(\d{1,2})\s?(?:gb)?\s?\+\s?(\d{2,4})\s?(gb|tb)?\b/i, m => Number(m[1]) <= 24 && Number(m[2]) >= 32 ? unitGB(m[2]!, m[3] ?? 'GB') : null);
  if (plus) return plus;
  // Phones: the single GB/TB value of 32 GB or more that is not marked as RAM (12gb 512gb -> 512GB).
  for (const text of texts) {
    const cleaned = text.replace(/(?<![\w.,])\d{1,3}\s?gb\s?(?:de\s+)?(?:memoria\s+)?ram\b|\bram\s?(?:de\s+)?\d{1,3}\s?gb\b/gi, ' ');
    const values = new Set([...cleaned.matchAll(/(?<![\w.,])(\d{1,4})\s?(gb|tb)\b/gi)]
      .filter(m => m[2]!.toLowerCase() === 'tb' || Number(m[1]) >= 32).map(m => unitGB(m[1]!, m[2]!)));
    if (values.size === 1) return [...values][0]!;
    if (values.size > 1) return null;
  }
  return null;
}
function camera(texts: string[]) {
  for (const text of texts) {
    const values = [...new Set([...text.matchAll(/(?<![\w.,])(\d{1,3})\s?mp\b/gi)].map(m => `${m[1]} MP`))];
    if (values.length) {
      const kind = /\bcamera\s+(dupla|tripla|quadrupla)\b/i.exec(text)?.[1];
      return `${kind ? kind.charAt(0).toUpperCase() + kind.slice(1).toLowerCase().replace('quadrupla', 'quádrupla') + ', ' : ''}${values.slice(0, 4).join(' + ')}`;
    }
  }
  return null;
}
const battery = (texts: string[]) => firstMatch(texts, /(?<![\w.,])(\d{3,5})\s?mah\b|(?<![\w.,])(\d{2,3})\s?wh\b/i, m => m[1] ? `${m[1]} mAh` : `${m[2]} Wh`);
const fiveG = (texts: string[]) => texts.some(t => /\b5g\b/i.test(t)) ? 'Sim' : null;

function tvSize(texts: string[]) {
  const value = screenSize(texts, 19, 120) ?? firstMatch(texts, /\b(?:smart\s+)?tv\s+(\d{2,3})\b(?!\s?(?:hz|w|gb|cm|mm))/i, m => Number(m[1]) >= 19 && Number(m[1]) <= 120 ? m[1]! : null)
    ?? firstMatch(texts, /(?<![\w.,])(\d{2,3})\s+(?=(?:hd|fhd|full\s+hd|uhd|4k|8k|led|qled|oled)\b)/i, m => Number(m[1]) >= 19 && Number(m[1]) <= 120 ? m[1]! : null);
  return value ? `${value} polegadas` : null;
}
function resolution(texts: string[]) {
  for (const text of texts) {
    if (/\b8k\b/i.test(text)) return '8K';
    if (/\b4k\b/i.test(text)) return '4K';
    if (/\b(?:uhd|ultra\s+hd)\b/i.test(text)) return 'UHD';
    if (/\b(?:full\s+hd|fhd|1080p)\b/i.test(text)) return 'Full HD';
    if (/\b(?:hd|720p)\b/i.test(text)) return 'HD';
  }
  return null;
}
const PANELS: Array<[RegExp, string]> = [[/\bneo\s+qled\b/i, 'Neo QLED'], [/\bmini\s?led\b/i, 'Mini LED'], [/\bqned\b/i, 'QNED'], [/\boled\b/i, 'OLED'],
  [/\bqled\b/i, 'QLED'], [/\bnanocell\b/i, 'NanoCell'], [/\bnano\b/i, 'Nano'], [/\bled\b/i, 'LED']];
const SYSTEMS: Array<[RegExp, string]> = [[/\bweb\s?os\b/i, 'webOS'], [/\btizen\b/i, 'Tizen'], [/\bgoogle\s+tv\b/i, 'Google TV'], [/\bandroid\s+tv\b/i, 'Android TV'],
  [/\broku\b/i, 'Roku TV'], [/\bvidaa\b/i, 'VIDAA'], [/\bfire\s+tv\b/i, 'Fire TV']];
const firstLabel = (texts: string[], list: Array<[RegExp, string]>) => { for (const text of texts) for (const [pattern, label] of list) if (pattern.test(text)) return label; return null; };

function capacity(texts: string[], type: CompareTypeId) {
  if (type === 'lavadoras') return firstMatch(texts, /(?<![\w.,])(\d{1,2}(?:[.,]\d)?)\s?kg\b/i, m => `${br(m[1]!)} kg`);
  return firstMatch(texts, /(?<![\w.,])(\d{1,4}(?:[.,]\d{1,2})?)\s?(?:l|lts?|litros?)\b/i, m => Number(num(m[1]!)) > 0 ? `${br(m[1]!)} L` : null);
}
const power = (texts: string[]) => firstMatch(texts, /(?<![\w.,])(\d{1,2}\.\d{3}|\d{2,5})\s?(?:w|watts?)\b/i, m => {
  const n = Number(m[1]!.replace('.', '')); return n >= 50 && n <= 10000 ? `${n.toLocaleString('pt-BR')} W` : null; });
const btu = (texts: string[]) => firstMatch(texts, /(?<![\w.,])(\d{1,2}\.?\d{3})\s?btu/i, m => `${Number(m[1]!.replace('.', '')).toLocaleString('pt-BR')} BTU/h`);
function voltage(texts: string[]) { for (const text of texts) { const v = voltagesOf(text); if (v.length) return v.join(' / '); } return null; }
const APPLIANCE_TYPES: Array<[RegExp, string]> = [[/\binverter\b/i, 'Inverter'], [/\bfrost\s?free\b/i, 'Frost Free'], [/\bduplex\b/i, 'Duplex'],
  [/\bfrench\s+door\b/i, 'French Door'], [/\bmulti\s?door\b/i, 'Multidoor'], [/\bjanela\b/i, 'Janela'], [/\bsplit\b/i, 'Split'], [/\bcassete\b/i, 'Cassete']];
function applianceType(texts: string[]) {
  for (const text of texts) { const found = APPLIANCE_TYPES.filter(([p]) => p.test(text)).map(([, l]) => l); if (found.length) return found.join(', '); }
  return null;
}
function efficiency(texts: string[]) {
  return firstMatch(texts, /\b(procel|classe(?:\s+de\s+eficiencia(?:\s+energetica)?)?|eficiencia\s+energetica(?:\s+classe)?|classificacao\s+energetica)\s*:?\s*([a-e])(?![\w+-])/i,
    m => /^[A-E]$/.test(m[2]!) ? `${/^procel/i.test(m[1]!) ? 'Procel' : 'Classe'} ${m[2]}` : null);
}

type Row = { label: string; read: (texts: string[], type: CompareTypeId) => string | null; only?: CompareTypeId[]; not?: CompareTypeId[] };
const ROWS: Record<CompareGroup, Row[]> = {
  device: [
    { label: 'Tela', read: (t, type) => { const v = type === 'notebooks' ? screenSize(t, 10, 19) ?? firstMatch(t, /(?<![\w.,])(1[0-8](?:[.,]\d)?)\s?(?=(?:fhd\+?|full\s+hd|wuxga|wqxga|qhd\+?|uhd|oled|ips|hd\+?|2\.?5k|3k|2k|retina)\b)/i, m => br(m[1]!)) : screenSize(t, 3, 9); return v ? `${v}"` : null; } },
    { label: 'Armazenamento', read: storage }, { label: 'Memória RAM', read: ram }, { label: 'Processador', read: processor },
    { label: 'Câmera', read: camera }, { label: 'Bateria', read: battery }, { label: '5G', read: fiveG },
  ],
  tv: [{ label: 'Tamanho', read: tvSize }, { label: 'Resolução', read: resolution }, { label: 'Tipo de painel', read: t => firstLabel(t, PANELS) }, { label: 'Sistema', read: t => firstLabel(t, SYSTEMS) }],
  appliance: [
    { label: 'Capacidade', read: capacity, not: ['ar-condicionado'] }, { label: 'Potência', read: power }, { label: 'BTU/h', read: btu, only: ['ar-condicionado'] },
    { label: 'Tensão', read: voltage }, { label: 'Tipo', read: applianceType }, { label: 'Selo de eficiência', read: efficiency },
  ],
};

export type CompareRow = { label: string; values: Array<string | null>; differs: boolean };
/** Characteristic rows for one type; values come from the title first, then the store description. */
export function compareRows(type: CompareTypeId, products: Array<{ title: string; description?: string | null }>): CompareRow[] {
  return ROWS[COMPARE_TYPES[type].group].filter(row => (!row.only || row.only.includes(type)) && !row.not?.includes(type)).map(row => {
    const values = products.map(p => row.read([plain(p.title), plain(p.description ?? '')].filter(Boolean), type));
    return { label: row.label, values, differs: differentValues(values) };
  });
}
/** Different when at least two products show distinct values; a missing value ("—") alone does not count. */
export function differentValues(values: Array<string | number | null | undefined>) {
  return new Set(values.filter(v => v !== null && v !== undefined && v !== '').map(v => String(v).toLowerCase())).size > 1;
}
/** Ids with the lowest valid price (ties all highlighted). */
export function lowestPriceIds(products: Array<{ id: string; price: number | null }>) {
  const prices = products.map(p => p.price).filter((p): p is number => typeof p === 'number' && p > 0);
  if (!prices.length) return [];
  const min = Math.min(...prices);
  return products.filter(p => p.price === min).map(p => p.id);
}
