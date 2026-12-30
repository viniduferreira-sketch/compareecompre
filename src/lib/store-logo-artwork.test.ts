import { describe, expect, it } from "vitest";
import { automaticLogoBackground, clearLogoMargins, peelUniformLogoFrames, trimmedLogoBounds } from "./store-logo-artwork";

const image = (rows: Array<Array<readonly [number, number, number, number]>>) => ({
  pixels: new Uint8ClampedArray(rows.flat(2)),
  width: rows[0]?.length ?? 0,
  height: rows.length,
});
const transparent: readonly [number, number, number, number] = [0, 0, 0, 0];
const white: readonly [number, number, number, number] = [255, 255, 255, 255];
const ink: readonly [number, number, number, number] = [20, 30, 40, 255];

describe("store logo background", () => {
  it("uses white for a transparent top-left corner", () => {
    expect(automaticLogoBackground(transparent)).toBeNull();
  });
  it("uses white for a nearly white top-left corner", () => {
    expect(automaticLogoBackground([248, 247, 246, 255])).toBeNull();
  });
  it("uses the exact top-left color for a colored corner", () => {
    expect(automaticLogoBackground([18, 52, 86, 255])).toBe("#123456");
  });
});

describe("store logo trimming", () => {
  it("removes transparent empty margins before fitting the artwork", () => {
    const { pixels, width, height } = image([
      [transparent, transparent, transparent, transparent],
      [transparent, ink, ink, transparent],
      [transparent, ink, ink, transparent],
      [transparent, transparent, transparent, transparent],
    ]);
    expect(trimmedLogoBounds(pixels, width, height)).toEqual({ x: 1, y: 1, width: 2, height: 2 });
  });
  it("removes near-white empty margins", () => {
    const { pixels, width, height } = image([
      [white, white, white],
      [white, ink, white],
      [white, white, white],
    ]);
    expect(trimmedLogoBounds(pixels, width, height)).toEqual({ x: 1, y: 1, width: 1, height: 1 });
  });
  it("does not erase a white transparent-background logo", () => {
    const { pixels, width, height } = image([
      [transparent, transparent, transparent],
      [transparent, white, transparent],
      [transparent, transparent, transparent],
    ]);
    expect(trimmedLogoBounds(pixels, width, height)).toEqual({ x: 1, y: 1, width: 1, height: 1 });
  });
  it("clears a colored outer background so it does not form a square inside the circle", () => {
    const orange: readonly [number, number, number, number] = [254, 80, 0, 255];
    const { pixels, width, height } = image([
      [orange, orange, orange],
      [orange, white, orange],
      [orange, orange, orange],
    ]);
    const result = clearLogoMargins(pixels, width, height);
    expect(result.pixels[3]).toBe(0);
    expect(result.bounds).toEqual({ x: 1, y: 1, width: 1, height: 1 });
    expect(result.pixels[4 * 4 + 3]).toBe(255);
  });
  it("preserves enclosed white lettering on a white background", () => {
    const red: readonly [number, number, number, number] = [200, 0, 0, 255];
    const { pixels, width, height } = image([
      [white, white, white, white, white],
      [white, red, red, red, white],
      [white, red, white, red, white],
      [white, red, red, red, white],
      [white, white, white, white, white],
    ]);
    const result = clearLogoMargins(pixels, width, height);
    expect(result.pixels[(2 * width + 2) * 4 + 3]).toBe(255);
  });
  it("uses the dark inner background for a framed logo like Tok & Stok", () => {
    const light: readonly [number, number, number, number] = [117, 212, 188, 255];
    const dark: readonly [number, number, number, number] = [0, 80, 60, 255];
    const rows = Array.from({ length: 9 }, (_, y) => Array.from({ length: 9 }, (_, x) => {
      if (x >= 2 && x <= 6 && y >= 2 && y <= 6) return x === 4 && y === 4 ? white : dark;
      return light;
    }));
    const raster = image(rows);
    const peeled = peelUniformLogoFrames(raster);
    expect(automaticLogoBackground(peeled.backgroundPixel)).toBe("#00503C");
    const cleared = clearLogoMargins(peeled.pixels, peeled.width, peeled.height, peeled.backgroundPixel);
    expect(cleared.pixels.some((value, index) => index % 4 === 3 && value === 255)).toBe(true);
    for (let index = 0; index < cleared.pixels.length; index += 4) {
      if ((cleared.pixels[index + 3] ?? 0) > 0) expect([...cleared.pixels.slice(index, index + 3)]).toEqual([255, 255, 255]);
    }
  });
  it("peels multiple nested frames but retains the innermost background", () => {
    const light: readonly [number, number, number, number] = [117, 212, 188, 255];
    const dark: readonly [number, number, number, number] = [0, 80, 60, 255];
    const rows = Array.from({ length: 13 }, (_, y) => Array.from({ length: 13 }, (_, x) => {
      if (x >= 4 && x <= 8 && y >= 4 && y <= 8) return x === 6 && y === 6 ? white : dark;
      if (x >= 2 && x <= 10 && y >= 2 && y <= 10) return light;
      return white;
    }));
    const peeled = peelUniformLogoFrames(image(rows));
    expect(automaticLogoBackground(peeled.backgroundPixel)).toBe("#00503C");
  });
  it("tolerates an isolated JPEG artifact in an otherwise uniform frame", () => {
    const light: readonly [number, number, number, number] = [117, 212, 188, 255];
    const artifact: readonly [number, number, number, number] = [166, 245, 226, 255];
    const dark: readonly [number, number, number, number] = [1, 96, 72, 255];
    const rows = Array.from({ length: 5 }, (_, y) => Array.from({ length: 200 }, (_, x) => {
      if (y === 0) return x === 199 ? artifact : light;
      if (y === 2 && (x === 100 || x === 101)) return white;
      return dark;
    }));
    const peeled = peelUniformLogoFrames(image(rows));
    expect(peeled.height).toBeLessThan(5);
    expect(automaticLogoBackground(peeled.backgroundPixel)).toBe("#016048");
  });
  it("keeps a plain white background instead of turning the artwork color into the circle", () => {
    const raster = image([
      [white, white, white],
      [white, ink, white],
      [white, white, white],
    ]);
    const peeled = peelUniformLogoFrames(raster);
    expect(peeled.width).toBe(3);
    expect(automaticLogoBackground(peeled.backgroundPixel)).toBeNull();
  });
});
