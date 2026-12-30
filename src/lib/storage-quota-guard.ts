/**
 * Keeps sign-in working when the browser's storage for this site is full.
 * On a quota error while saving a login key (sb-*), it removes other stale sb-* keys and retries once;
 * if storage still refuses, the value is kept in memory for this tab so the session keeps working until reload.
 */
type StorageLike = Pick<Storage, "length" | "key" | "removeItem">;
const AUTH_PREFIX = "sb-";

export function isQuotaError(error: unknown) {
  if (!(error instanceof Error) && !(typeof DOMException !== "undefined" && error instanceof DOMException)) return false;
  const e = error as { name?: string; code?: number };
  return e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22 || e.code === 1014;
}

/** Removes every sb-* key except the one being saved; returns how many were removed. */
export function clearStaleAuthKeys(storage: StorageLike, keep: string) {
  const stale: string[] = [];
  for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k && k.startsWith(AUTH_PREFIX) && k !== keep) stale.push(k); }
  stale.forEach((k) => storage.removeItem(k));
  return stale.length;
}

export function guardedSetItem(storage: StorageLike, originalSet: (k: string, v: string) => void, memory: Map<string, string>, key: string, value: string) {
  try { originalSet(key, value); memory.delete(key); return "stored" as const; }
  catch (error) {
    if (!key.startsWith(AUTH_PREFIX) || !isQuotaError(error)) throw error;
    try { storage.removeItem(key); } catch { /* ignore */ }
    clearStaleAuthKeys(storage, key);
    try { originalSet(key, value); memory.delete(key); console.warn("[auth-storage] armazenamento cheio: sessões antigas removidas e sessão salva."); return "retried" as const; }
    catch (retryError) {
      if (!isQuotaError(retryError)) throw retryError;
      memory.set(key, value);
      console.warn("[auth-storage] armazenamento do navegador cheio: sessão mantida só nesta aba.");
      return "memory" as const;
    }
  }
}

let installed = false;
export function installStorageQuotaGuard() {
  if (installed || typeof window === "undefined" || typeof Storage === "undefined") return;
  installed = true;
  const proto = Storage.prototype;
  const set = proto.setItem, get = proto.getItem, remove = proto.removeItem;
  const memory = new Map<string, string>();
  proto.setItem = function (this: Storage, key: string, value: string) {
    if (this !== window.localStorage) return set.call(this, key, value);
    guardedSetItem(this, (k, v) => set.call(this, k, v), memory, String(key), String(value));
  };
  proto.getItem = function (this: Storage, key: string) {
    if (this === window.localStorage && memory.has(key)) return memory.get(key) ?? null;
    return get.call(this, key);
  };
  proto.removeItem = function (this: Storage, key: string) {
    if (this === window.localStorage) memory.delete(key);
    return remove.call(this, key);
  };
}
