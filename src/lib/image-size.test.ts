import { describe, expect, it } from 'vitest';
import { imageSize } from './image-size';

describe('imageSize', () => {
  it('reads a PNG header', () => {
    const png = new Uint8Array(24); png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    png.set([0, 0, 0x03, 0x20], 16); png.set([0, 0, 0x01, 0xf4], 20);
    expect(imageSize(png)).toEqual({ width: 800, height: 500 });
  });
  it('reads a JPEG frame after other segments', () => {
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0xc2, 0x03, 0x20, 0x03, 0, 0, 0, 0]);
    expect(imageSize(jpg)).toEqual({ width: 800, height: 450 });
  });
  it('returns null for unknown bytes', () => expect(imageSize(new Uint8Array([1, 2, 3, 4, 5]))).toBeNull());
});
