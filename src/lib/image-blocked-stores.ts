import { getImageBlockedStores } from './partner-stores.functions';

let cached: { at: number; value: Promise<string[]> } | null = null;
/** Stores listed without photos (admin "Imagens liberadas" off); cached five minutes, empty on failure. */
export function imageBlockedStores(): Promise<string[]> {
  if (!cached || Date.now() - cached.at > 5 * 60_000) {
    const value = getImageBlockedStores().catch(() => { cached = null; return [] as string[]; });
    cached = { at: Date.now(), value };
  }
  return cached.value;
}
