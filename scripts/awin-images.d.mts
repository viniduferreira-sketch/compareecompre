export const AWIN_IMAGE_COLUMNS: readonly string[];
export function awinImages(row: Record<string, string | undefined>): string[];
export function setAwinImages(row: Record<string, string | undefined>, urls: string[]): void;
