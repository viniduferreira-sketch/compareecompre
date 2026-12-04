import { describe, expect, it } from "vitest";
import { automaticLogoBackground, clearLogoMargins, trimmedLogoBounds } from "./store-logo-artwork";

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
});
