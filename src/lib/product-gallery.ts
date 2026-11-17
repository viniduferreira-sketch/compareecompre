/** Product-page gallery only: Awin's images2.productserve.com resizes are requested at 800 px, and resized copies of the same photo collapse into one. */
const PRODUCTSERVE_HOST = "images2.productserve.com";
export const GALLERY_IMAGE_SIZE = 800;

function photoKey(value: string) {
  return value.trim().replace(/^(?:ssl:|https?:\/\/)/i, "").replace(/^([^/]+)/, host => host.toLowerCase())
    // VTEX stores serve one photo at several sizes: /arquivos/ids/123, /arquivos/ids/123-1000-1000/name.jpg
    .replace(/(\/arquivos\/ids\/\d+(?:_\d+)?)(?:-\d+-\d+)?(?:\/[^?#]*)?(?:[?#].*)?$/i, "$1");
}

function productserve(value: string) {
  try {
    const url = new URL(value);
    return url.hostname === PRODUCTSERVE_HOST ? url : null;
  } catch { return null; }
}

export function productGalleryImages(images: string[]) {
  const resized = new Map<string, string>();
  const originals: string[] = [];
  for (const image of images) {
    const url = productserve(image);
    if (!url) { originals.push(image); continue; }
    const source = url.searchParams.get("url");
    const key = source ? photoKey(source) : image;
    if (resized.has(key)) continue;
    url.searchParams.set("w", String(GALLERY_IMAGE_SIZE));
    url.searchParams.set("h", String(GALLERY_IMAGE_SIZE));
    resized.set(key, url.href);
  }
  const seen = new Set(resized.keys());
  const distinctOriginals = originals.filter(image => {
    const key = photoKey(image);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return [...resized.values(), ...distinctOriginals];
}
