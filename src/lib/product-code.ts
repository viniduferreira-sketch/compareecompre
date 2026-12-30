/**
 * Public product addresses that do not name the partner network.
 *
 * Internal IDs ("awin-<merchant>-<product>", "MLB<number>") stay in the database and on the server.
 * Visitors only ever see /produto/<product-name>-<code> and /ir/<code>, where <code> is 12 letters and digits.
 * The code is reversible on the server, so no lookup table is needed and every existing product keeps working.
 * Old addresses (/produto/awin-…) are still understood and answered with a 301 to the new address.
 */

const MASK = (1n << 62n) - 1n;
const MOD = 1n << 62n;
// Mixing constants (odd multipliers are invertible modulo 2^62). They only scramble the number; they are not a secret.
const A = 0x2545f4914f6cdd1dn & MASK;
const B = 0x1b873593cc9e2d51n & MASK;
const K1 = 0x3c6ef372fe94f82bn & MASK;
const K2 = 0x0a54ff53a5f1d36fn & MASK;
const CODE_LENGTH = 12;
const CODE_PATTERN = /^[0-9a-z]{12}$/;
// Fallback for IDs that do not fit in 62 bits: "x" + scrambled hex (longer, still without the network name).
const FALLBACK_PATTERN = /^x[0-9a-f]{6,240}$/;
const FALLBACK_KEY = 'cec-produto';

const LEGACY_AWIN = /^awin-(0|[1-9]\d{0,6})-(0|[1-9]\d{0,12})$/;
const LEGACY_ML = /^MLB(0|[1-9]\d{0,17})$/;
const ML_ID = /^MLB\d{1,18}$/i;
/** Every internal ID the catalogue uses: Awin, the former Lovable/Lomadee records and Mercado Livre catalogue IDs. */
export const LEGACY_PRODUCT_ID = /^(?:(?:awin|lomadee)-[\w.]+-[\w.-]+|MLB\d{1,18})$/i;

function inverse(value: bigint): bigint {
  // Newton iteration for the inverse of an odd number modulo 2^62.
  let x = value;
  for (let i = 0; i < 6; i++) x = (x * (2n - value * x)) & MASK;
  return x;
}
const A_INV = inverse(A);
const B_INV = inverse(B);

const mix = (x: bigint) => ((((x * A) % MOD) ^ K1) * B % MOD) ^ K2;
const unmix = (y: bigint) => ((((y ^ K2) * B_INV) % MOD ^ K1) * A_INV) % MOD;

function packed(objectID: string): bigint | null {
  const awin = LEGACY_AWIN.exec(objectID);
  if (awin) {
    const merchant = BigInt(awin[1]!), product = BigInt(awin[2]!);
    if (merchant < 1n << 20n && product < 1n << 40n) return (0n << 60n) | (merchant << 40n) | product;
    return null;
  }
  const ml = LEGACY_ML.exec(objectID);
  if (ml) {
    const number = BigInt(ml[1]!);
    if (number < 1n << 60n) return (1n << 60n) | number;
  }
  return null;
}

function unpacked(value: bigint): string | null {
  const tag = value >> 60n;
  const body = value & ((1n << 60n) - 1n);
  if (tag === 0n) return `awin-${body >> 40n}-${body & ((1n << 40n) - 1n)}`;
  if (tag === 1n) return `MLB${body}`;
  return null;
}

function scramble(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = bytes[i]! ^ FALLBACK_KEY.charCodeAt(i % FALLBACK_KEY.length) ^ ((i * 37) & 0xff);
  return out;
}

/** The public code of an internal product ID. */
export function productCode(objectID: string): string {
  const value = packed(objectID);
  if (value !== null) return mix(value).toString(36).padStart(CODE_LENGTH, '0');
  const bytes = scramble(new TextEncoder().encode(objectID));
  return `x${Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')}`;
}

/** The internal ID behind a public code, or null when the code is not one of ours. */
export function objectIdFromCode(code: string): string | null {
  if (CODE_PATTERN.test(code)) {
    let value = 0n;
    for (const char of code) value = value * 36n + BigInt(parseInt(char, 36));
    if (value >= MOD) return null;
    const id = unpacked(unmix(value));
    return id && productCode(id) === code ? id : null;
  }
  if (FALLBACK_PATTERN.test(code) && code.length % 2 === 1) {
    const hex = code.slice(1);
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    const id = new TextDecoder().decode(scramble(bytes));
    return LEGACY_PRODUCT_ID.test(id) && productCode(id) === code ? id : null;
  }
  return null;
}

/** Readable part of the address: the product name without accents, in lower case, up to about 70 characters. */
export function productSlug(title: string | null | undefined): string {
  const words = String(title ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  let slug = '';
  for (const word of words) {
    const next = slug ? `${slug}-${word}` : word;
    if (next.length > 70) break;
    slug = next;
  }
  return slug.slice(0, 70);
}

/** True when the value is already a public product address part (name + code or code alone). */
export function isPublicProductId(value: string): boolean {
  const code = value.slice(value.lastIndexOf('-') + 1);
  return !LEGACY_PRODUCT_ID.test(value) && objectIdFromCode(code) !== null;
}

/** /produto/<this>: product name + code. Already-public values are returned unchanged. */
export function publicProductId(objectID: string, title?: string | null): string {
  if (!objectID || isPublicProductId(objectID)) return objectID;
  const slug = productSlug(title);
  const code = productCode(objectID);
  return slug ? `${slug}-${code}` : code;
}

/** Full public product URL. */
export function productUrl(objectID: string, title?: string | null, origin = 'https://compareecompre.com'): string {
  return `${origin}/produto/${publicProductId(objectID, title)}`;
}

/** The site's own outbound route for a product's "Ir à loja" button. */
export function outboundPath(objectID: string): string {
  return `/ir/${isPublicProductId(objectID) ? objectID.slice(objectID.lastIndexOf('-') + 1) : productCode(objectID)}`;
}

/**
 * Reads whatever arrives as a product ID (new public address part, bare code or old internal ID)
 * and returns the internal ID, or null when it is none of them.
 */
export function resolveProductId(value: string | null | undefined): { objectID: string; legacy: boolean } | null {
  const input = String(value ?? '').trim();
  if (!input || input.length > 260) return null;
  if (LEGACY_PRODUCT_ID.test(input)) return { objectID: input, legacy: true };
  const code = input.slice(input.lastIndexOf('-') + 1);
  const objectID = objectIdFromCode(code);
  return objectID ? { objectID, legacy: false } : null;
}

/** Internal ID for server code that accepts both forms; unknown values pass through unchanged. */
export function toObjectId(value: string): string {
  return resolveProductId(value)?.objectID ?? value;
}

/** Network of an internal ID, derived on the server so the browser never has to send or know it. */
export function productNetwork(objectID: string): 'awin' | 'lomadee' | 'mercadolivre' | null {
  if (objectID.startsWith('awin-')) return 'awin';
  if (objectID.startsWith('lomadee-')) return 'lomadee';
  if (ML_ID.test(objectID)) return 'mercadolivre';
  return null;
}

/** Coupons get the same treatment: /ir/cupom/<code> instead of the provider's tracked link. */
export function couponCode(couponId: string): string {
  const bytes = scramble(new TextEncoder().encode(couponId));
  return `c${Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')}`;
}

export function couponIdFromCode(code: string): string | null {
  if (!/^c(?:[0-9a-f]{2}){1,160}$/.test(code)) return null;
  const hex = code.slice(1);
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return new TextDecoder().decode(scramble(bytes));
}
