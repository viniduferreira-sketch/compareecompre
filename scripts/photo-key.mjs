/**
 * Identity of a photo regardless of size or CDN host, so the gallery never repeats one picture.
 * VTEX stores serve one image id at many sizes and on two hosts:
 *   legobrasil.vteximg.com.br/arquivos/ids/170103_2 = legobrasil.vtexassets.com/arquivos/ids/170103-1000-auto/x.jpg
 */
export function photoKey(value) {
  const text = String(value ?? '').trim().replace(/^(?:ssl:|https?:\/\/)/i, '').replace(/^([^/]+)/, host => host.toLowerCase());
  const vtex = /^([a-z0-9-]+)\.(?:vteximg\.com\.br|vtexassets\.com)\/arquivos\/ids\/(\d+)/i.exec(text);
  return vtex ? `vtex:${vtex[1]}/${vtex[2]}` : text;
}
