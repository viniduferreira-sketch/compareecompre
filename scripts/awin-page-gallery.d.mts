export const PAGE_GALLERY_UA: string;
export interface RobotsRule { allow: boolean; pattern: string; regex: RegExp }
export function robotsRules(text: string): RobotsRule[];
export function robotsAllows(rules: RobotsRule[], url: string): boolean;
export function readRobots(origin: string, fetchImpl?: typeof fetch): Promise<{ blocked: boolean; status?: number | null; rules: RobotsRule[] }>;
export function jsonLdProductImages(html: string, pageUrl: string): string[];
export function vtexSkuImages(html: string, pageUrl: string): string[];
export function extraPagePhotos(html: string, pageUrl: string, feedImages?: string[]): string[];
export function imageLoads(url: string, fetchImpl?: typeof fetch): Promise<boolean | null>;
export function readPagePhotos(pageUrl: string, feedImages: string[], options?: { fetchImpl?: typeof fetch; checkImage?: (url: string) => Promise<boolean | null> }): Promise<{ status: 'ok' | 'none' | 'gone' | 'blocked' | 'error'; images: string[]; unverified: number }>;
