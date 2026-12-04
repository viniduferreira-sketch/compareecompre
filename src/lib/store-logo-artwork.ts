export type LogoBounds = { x: number; y: number; width: number; height: number };

const TRANSPARENT_ALPHA = 32;
const NEAR_WHITE_CHANNEL = 245;
const COLORED_MARGIN_TOLERANCE = 28;

const channelHex = (value: number) => Math.round(value).toString(16).padStart(2, "0");

/** Transparent and near-white corners intentionally use the semantic card background (white in the public theme). */
export function automaticLogoBackground(pixel: readonly [number, number, number, number]): string | null {
  const [red, green, blue, alpha] = pixel;
  if (alpha < TRANSPARENT_ALPHA || (red >= NEAR_WHITE_CHANNEL && green >= NEAR_WHITE_CHANNEL && blue >= NEAR_WHITE_CHANNEL)) return null;
  return `#${channelHex(red)}${channelHex(green)}${channelHex(blue)}`.toUpperCase();
}

function pixelAt(pixels: Uint8ClampedArray, index: number): readonly [number, number, number, number] {
  const offset = index * 4;
  return [pixels[offset] ?? 0, pixels[offset + 1] ?? 0, pixels[offset + 2] ?? 0, pixels[offset + 3] ?? 0];
}

function contentBounds(pixels: Uint8ClampedArray, width: number, height: number): LogoBounds {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if ((pixels[(y * width + x) * 4 + 3] ?? 0) < TRANSPARENT_ALPHA) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left || bottom < top) return { x: 0, y: 0, width, height };
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** Removes only background connected to an edge, preserving enclosed artwork and lettering. */
export function clearLogoMargins(pixels: Uint8ClampedArray, width: number, height: number) {
  const cleared = new Uint8ClampedArray(pixels);
  if (width < 1 || height < 1) return { pixels: cleared, bounds: { x: 0, y: 0, width: 0, height: 0 } };
  const corner = pixelAt(pixels, 0);
  const transparentCorner = corner[3] < TRANSPARENT_ALPHA;
  const whiteCorner = automaticLogoBackground(corner) === null && !transparentCorner;
  const isMargin = (index: number) => {
    const [red, green, blue, alpha] = pixelAt(pixels, index);
    return alpha < TRANSPARENT_ALPHA
      || (whiteCorner && red >= NEAR_WHITE_CHANNEL && green >= NEAR_WHITE_CHANNEL && blue >= NEAR_WHITE_CHANNEL)
      || (!transparentCorner && !whiteCorner
        && Math.abs(red - corner[0]) <= COLORED_MARGIN_TOLERANCE
        && Math.abs(green - corner[1]) <= COLORED_MARGIN_TOLERANCE
        && Math.abs(blue - corner[2]) <= COLORED_MARGIN_TOLERANCE);
  };
  const visited = new Uint8Array(width * height);
  const stack: number[] = [];
  const add = (index: number) => {
    if (!visited[index] && isMargin(index)) {
      visited[index] = 1;
      stack.push(index);
    }
  };
  for (let x = 0; x < width; x += 1) { add(x); add((height - 1) * width + x); }
  for (let y = 0; y < height; y += 1) { add(y * width); add(y * width + width - 1); }
  while (stack.length) {
    const index = stack.pop()!;
    cleared[index * 4 + 3] = 0;
    const x = index % width;
    const y = Math.floor(index / width);
    if (x > 0) add(index - 1);
    if (x + 1 < width) add(index + 1);
    if (y > 0) add(index - width);
    if (y + 1 < height) add(index + width);
  }
  return { pixels: cleared, bounds: contentBounds(cleared, width, height) };
}

/** Finds the non-empty artwork box; no pixels are stretched or removed from inside that box. */
export function trimmedLogoBounds(pixels: Uint8ClampedArray, width: number, height: number): LogoBounds {
  return clearLogoMargins(pixels, width, height).bounds;
}
