type Row = Record<string, string | undefined>;
type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;
export function imageIsLive(url: string, fetchImpl?: FetchLike): Promise<boolean | null>;
export function feedImagesAreDead(rows: Row[], fetchImpl?: FetchLike): Promise<boolean>;
export function pageOgImage(html: string, pageUrl: string): string | null;
export function resolvePageImage(pageUrl: string, fetchImpl?: FetchLike): Promise<{ image: string; page: string; gone?: undefined } | { gone: true; image?: undefined } | null>;
export function repairDeadFeedImages(rows: Row[], options?: { fetchImpl?: FetchLike; maxRows?: number; concurrency?: number; delayMs?: number }): Promise<{ repaired: number; missing: number; unavailable: number; checked: boolean }>;
