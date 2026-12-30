import { decodeHTML } from 'entities';

/** Plain partner text only; decode entities before stripping even encoded tags. */
export function partnerDescription(value: unknown): string {
  if (typeof value !== 'string') return '';
  return decodeHTML(value).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>|<\/p>|<\/li>/gi, '\n')
    .replace(/<[^>]*>/g, ' ').replace(/\u00a0/g, ' ').trim();
}

export function partnerAttributes(record: Record<string, unknown>, source: string) {
  const attributes: Array<{ name: string; value: string; source: string }> = [];
  const add = (name: unknown, value: unknown) => {
    const label = partnerDescription(name), text = partnerDescription(value);
    if (!label || !text || attributes.some(attr => attr.name.toLowerCase() === label.toLowerCase())) return;
    attributes.push({ name: label, value: text, source });
  };
  if (Array.isArray(record['attributes'])) for (const attr of record['attributes']) {
    if (attr && typeof attr === 'object') add(attr.name, attr.value ?? attr.value_name);
  }
  for (const [label, keys] of [
    ['Marca', ['brand', 'brand_name']], ['Modelo', ['model', 'product_model', 'model_number']],
    ['Cor', ['colour', 'color']], ['Dimensões', ['dimensions']], ['Garantia', ['warranty', 'guarantee']],
    ['EAN', ['ean', 'gtin', 'product_GTIN']], ['Especificações', ['specifications']],
  ] as const) for (const key of keys) add(label, record[key]);
  return attributes;
}
/** Product-page technical sheet order; labels not listed keep their partner order after these. */
export const SPEC_ORDER = ['Marca', 'EAN', 'Cor', 'Tamanho', 'Público', 'Material', 'Código do fabricante'] as const;

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** Technical sheet for the product page: every non-empty feed field (size, audience, material, manufacturer code included). */
export function productSpecAttributes(record: Record<string, unknown>, source: string) {
  const attributes = partnerAttributes(record, source);
  const has = (name: string) => attributes.some(attr => attr.name.toLowerCase() === name.toLowerCase());
  const add = (name: string, value: unknown) => {
    const text = Array.isArray(value) ? value.map(partnerDescription).filter(Boolean).join(', ') : partnerDescription(value);
    if (text && !has(name)) attributes.push({ name, value: name === 'Público' ? capitalize(text) : text, source });
  };
  for (const [label, keys] of [
    ['Tamanho', ['size', 'Fashion:size']], ['Público', ['suitable_for', 'Fashion:suitable_for', 'audience']],
    ['Material', ['material', 'Fashion:material']], ['Código do fabricante', ['mpn']],
  ] as const) for (const key of keys) add(label, record[key]);
  const rank = (name: string) => { const index = (SPEC_ORDER as readonly string[]).indexOf(name); return index < 0 ? SPEC_ORDER.length : index; };
  return attributes.map((attr, index) => ({ attr, index })).sort((a, b) => rank(a.attr.name) - rank(b.attr.name) || a.index - b.index).map(({ attr }) => attr);
}
