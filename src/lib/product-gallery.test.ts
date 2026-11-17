import { describe, expect, it } from "vitest";
import { productGalleryImages } from "./product-gallery";

const ps = (size: number, source: string) =>
  `https://images2.productserve.com/?w=${size}&h=${size}&bg=white&trim=5&t=letterbox&url=${encodeURIComponent(source)}&feedId=85451&k=abc`;

describe("productGalleryImages", () => {
  it("keeps one 800 px image when the feed repeats the same photo at 200 px, original and 70 px", () => {
    const original = "https://mizunobr.vteximg.com.br/arquivos/ids/303936_2";
    const gallery = productGalleryImages([ps(200, "ssl:mizunobr.vteximg.com.br/arquivos/ids/303936_2"), original, ps(70, "ssl:mizunobr.vteximg.com.br/arquivos/ids/303936_2")]);
    expect(gallery).toHaveLength(1);
    const url = new URL(gallery[0]!);
    expect(url.hostname).toBe("images2.productserve.com");
    expect(url.searchParams.get("w")).toBe("800");
    expect(url.searchParams.get("h")).toBe("800");
    expect(url.searchParams.get("k")).toBe("abc");
  });

  it("keeps store photos that are different from each other", () => {
    const gallery = productGalleryImages([
      ps(200, "ssl:loja.com/a.jpg"), "https://loja.com/a.jpg", "https://loja.com/b.jpg", "https://loja.com/b.jpg", "https://loja.com/c.jpg",
    ]);
    expect(gallery.slice(1)).toEqual(["https://loja.com/b.jpg", "https://loja.com/c.jpg"]);
  });

  it("leaves non-Awin images unchanged", () => {
    expect(productGalleryImages(["https://http2.mlstatic.com/x.jpg", "https://http2.mlstatic.com/y.jpg"]))
      .toEqual(["https://http2.mlstatic.com/x.jpg", "https://http2.mlstatic.com/y.jpg"]);
  });

  it("shows each extra feed photo once, even when the store repeats it at another size", () => {
    const gallery = productGalleryImages([
      ps(200, "ssl:loja.vteximg.com.br/arquivos/ids/100_2"),
      "https://loja.vteximg.com.br/arquivos/ids/100_2",
      "https://loja.vteximg.com.br/arquivos/ids/100_2-1000-1000/foto.jpg",
      "https://loja.vteximg.com.br/arquivos/ids/101",
      "https://loja.vteximg.com.br/arquivos/ids/102-500-500/outra.jpg",
    ]);
    expect(gallery.slice(1)).toEqual([
      "https://loja.vteximg.com.br/arquivos/ids/101",
      "https://loja.vteximg.com.br/arquivos/ids/102-500-500/outra.jpg",
    ]);
  });
});
