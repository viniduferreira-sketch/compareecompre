export const ADMIN_EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export function normalizeAdminEmail(value: string) { return value.trim().toLowerCase(); }
export function isValidAdminEmail(value: string) { const e = normalizeAdminEmail(value); return e.length <= 254 && ADMIN_EMAIL_PATTERN.test(e); }
/** Only absolute http(s) origins without path are accepted as e-mail return addresses. */
export function safeOrigin(value: string) {
  try { const u = new URL(value); return (u.protocol === "https:" || u.hostname === "localhost") && u.origin === value ? u.origin : null; } catch { return null; }
}
export const MIN_PASSWORD = 8;
