/** Ordered feed image candidates shared by normalization and workflow priority. */
export const AWIN_IMAGE_COLUMNS = ['aw_image_url', 'merchant_image_url', 'large_image', 'alternate_image', 'aw_thumb_url', 'merchant_thumb_url', 'alternate_image_two', 'alternate_image_three', 'alternate_image_four'];
function httpImage(value) {
  const text = value?.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}
export function awinImages(row) {
  // page_image_url is set by the importer only when the feed's own image URLs answer 404/410:
  // then the product page photo replaces them, and '' means no valid photo (site placeholder).
  if (typeof row.page_image_url === 'string') { const page = httpImage(row.page_image_url); return page ? [page] : []; }
  return [...new Set(AWIN_IMAGE_COLUMNS.flatMap(column => { const url = httpImage(row[column]); return url ? [url] : []; }))];
}
