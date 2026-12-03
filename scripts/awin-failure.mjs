// Turns importer errors into reasons safe to store and show in the admin history.
// Feed URLs carry the Awin API key, so raw messages are never stored: only our own known
// messages, HTTP status codes, error names and network error codes.
const KNOWN = [
  /^HTTP \d{3}: [^:/]{3,80}\.?$/,
  /^Feed Awin vazio\.$/,
  /^Limite de 3 redirecionamentos do feed excedido\.$/,
  /^Use uma URL HTTPS do domínio productdata\.awin\.com\.$/,
];
export function safeReason(text, max = 400) {
  return String(text ?? '')
    .replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, '[endereço oculto]')
    .replace(/apikey\/\S+/gi, 'apikey/[oculto]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}
export function describeFailure(error) {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'tempo esgotado';
  if (typeof error?.importStatus === 'number') return `o site respondeu HTTP ${error.importStatus}`;
  const message = String(error?.message ?? '');
  if (KNOWN.some(pattern => pattern.test(message))) return message.replace(/\.$/, '');
  const code = error?.cause?.code ?? error?.code;
  if (typeof code === 'string' && /^[A-Z0-9_]{2,40}$/.test(code)) return `erro de conexão (${code})`;
  if (error?.name === 'TypeError' && /fetch failed/i.test(message)) return 'erro de conexão';
  if (error?.name === 'RangeError') return 'memória ou limite interno excedido';
  return 'erro inesperado';
}
