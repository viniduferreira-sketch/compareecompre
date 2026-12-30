const encoder = new TextEncoder();
function hex(bytes: Uint8Array) { return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''); }
export async function digest(value: string) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))); }
export function randomNonce() { return hex(crypto.getRandomValues(new Uint8Array(32))); }
async function encryptionKey(secret: string) {
  return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', encoder.encode(secret)), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function encryptPageToken(token: string, pageId: string, secret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const result = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(pageId) }, await encryptionKey(secret), encoder.encode(token));
  return `v1.${hex(iv)}.${hex(new Uint8Array(result))}`;
}
export async function decryptPageToken(value: string, pageId: string, secret: string) {
  const [version, ivHex, dataHex] = value.split('.');
  if (version !== 'v1' || !ivHex || !dataHex || !/^[a-f0-9]{24}$/.test(ivHex) || !/^(?:[a-f0-9]{2})+$/.test(dataHex)) throw new Error('Credencial da página inválida. Reconecte a conta.');
  const bytes = (input: string) => Uint8Array.from(input.match(/.{2}/g) ?? [], h => parseInt(h, 16));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(ivHex), additionalData: encoder.encode(pageId) }, await encryptionKey(secret), bytes(dataHex)));
}
export async function verifyFacebookSignature(body: string, signature: string | null, secret: string) {
  if (!signature || !/^sha256=[a-f0-9]{64}$/.test(signature)) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const bytes = Uint8Array.from(signature.slice(7).match(/.{2}/g) ?? [], h => parseInt(h, 16));
  return crypto.subtle.verify('HMAC', key, bytes, encoder.encode(body));
}