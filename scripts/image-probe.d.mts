type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;
export const MIN_PHOTO_SIDE: number;
export const PLACEHOLDER_MIN_PRODUCTS: number;
export function imageSize(bytes: Uint8Array): { width: number; height: number } | null;
export function photoVerdict(input: { status: number; contentType: string | null; finalUrl: string | null; size: { width: number; height: number } | null }): string | null;
export function probePhoto(url: string, fetchImpl?: FetchLike): Promise<{ reason: string | null; hash: string | null } | null>;
export function placeholderHashes(items: Array<{ store: string; hash: string | null; title?: string | null }>): Set<string>;
export function probeMany(urls: string[], options?: { fetchImpl?: FetchLike; concurrency?: number; onProgress?: (done: number, total: number) => void }): Promise<Map<string, { reason: string | null; hash: string | null } | null>>;
export function markMissingFeedPhotos(rows: Array<Record<string, string | undefined>>, options?: { fetchImpl?: FetchLike; concurrency?: number }): Promise<{ checked: number; missing: number; reasons: Record<string, number> }>;
