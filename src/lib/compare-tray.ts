import { useSyncExternalStore } from 'react';
import { COMPARE_LIMIT, compareBlockReason, compareTypeOf, manufacturerCodes, type CompareBlock, type CompareIdentity } from './compare-products';

/** Products picked for the side-by-side comparison, kept in this browser only (no account or server copy). */
export type CompareTrayItem = CompareIdentity & { imageUrl: string | null; price: number | null; store: string };
export type CompareTrayInput = { id: string; title: string; imageUrl?: string | null; price?: number | null; store: string; extraCodes?: Array<string | null | undefined> };

const KEY = 'cc-compare-v1';
const EMPTY: CompareTrayItem[] = [];
let items: CompareTrayItem[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function read(): CompareTrayItem[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(parsed)) return EMPTY;
    return parsed.filter((item): item is CompareTrayItem => Boolean(item) && typeof item.id === 'string' && typeof item.title === 'string' && Array.isArray(item.codes))
      .map(item => ({ ...item, type: compareTypeOf(item.title) })).filter(item => item.type).slice(0, COMPARE_LIMIT);
  } catch { return EMPTY; }
}
function write(next: CompareTrayItem[]) {
  items = next;
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Private mode: the selection still works on this page. */ }
  listeners.forEach(listener => listener());
}
function subscribe(listener: () => void) {
  if (!loaded) { loaded = true; items = read(); }
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key === KEY) { items = read(); listeners.forEach(l => l()); } };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage); };
}

export function trayItem(input: CompareTrayInput): CompareTrayItem {
  return { id: input.id, title: input.title, type: compareTypeOf(input.title), codes: manufacturerCodes(input.title, input.extraCodes ?? []),
    imageUrl: input.imageUrl ?? null, price: input.price ?? null, store: input.store };
}
export function addToCompare(input: CompareTrayInput, replace = false): CompareBlock | null {
  const item = trayItem(input);
  const current = replace ? EMPTY : items;
  const reason = compareBlockReason(current, item);
  if (reason) return reason;
  if (!current.some(existing => existing.id === item.id)) write([...current, item]);
  return null;
}
export const removeFromCompare = (id: string) => write(items.filter(item => item.id !== id));
export const clearCompare = () => write(EMPTY);

export function useCompareTray() {
  return useSyncExternalStore(subscribe, () => (loaded ? items : EMPTY), () => EMPTY);
}
