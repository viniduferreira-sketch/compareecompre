import { useEffect, useState } from "react";
import { automaticLogoBackground, clearLogoMargins } from "./store-logo-artwork";

export type StoreLogoArtwork = { source: string; src: string; background: string | null };

const cache = new Map<string, Promise<Omit<StoreLogoArtwork, "source">>>();

async function processLogo(source: string): Promise<Omit<StoreLogoArtwork, "source">> {
  const image = new Image();
  image.decoding = "async";
  image.crossOrigin = "anonymous";
  image.src = source;
  await image.decode();
  const sourceWidth = image.naturalWidth;
  const sourceHeight = image.naturalHeight;
  if (!sourceWidth || !sourceHeight) throw new Error("Logo sem dimensões válidas.");

  const scale = Math.min(1, 512 / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const analysis = document.createElement("canvas");
  analysis.width = width;
  analysis.height = height;
  const context = analysis.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Não foi possível analisar a logo.");
  context.drawImage(image, 0, 0, width, height);
  const imageData = context.getImageData(0, 0, width, height);
  const background = automaticLogoBackground([imageData.data[0] ?? 0, imageData.data[1] ?? 0, imageData.data[2] ?? 0, imageData.data[3] ?? 0]);
  const { pixels, bounds } = clearLogoMargins(imageData.data, width, height);
  context.putImageData(new ImageData(pixels, width, height), 0, 0);

  const output = document.createElement("canvas");
  output.width = Math.max(1, bounds.width);
  output.height = Math.max(1, bounds.height);
  const outputContext = output.getContext("2d");
  if (!outputContext) throw new Error("Não foi possível recortar a logo.");
  outputContext.drawImage(analysis, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, output.width, output.height);
  return { src: output.toDataURL("image/png"), background };
}

function cachedLogo(source: string) {
  const existing = cache.get(source);
  if (existing) return existing;
  const processing = processLogo(source);
  cache.set(source, processing);
  void processing.catch(() => cache.delete(source));
  return processing;
}

/** Browser-only canvas processing; SSR keeps the safe original until hydration. */
export function useStoreLogoArtwork(source: string | undefined) {
  const [artwork, setArtwork] = useState<StoreLogoArtwork | null>(null);
  useEffect(() => {
    let active = true;
    setArtwork(null);
    if (!source) return () => { active = false; };
    void cachedLogo(source).then(result => {
      if (active) setArtwork({ source, ...result });
    }).catch(() => {
      // Cross-origin images without canvas permission still render uncropped rather than disappearing.
    });
    return () => { active = false; };
  }, [source]);
  return artwork?.source === source ? artwork : null;
}
