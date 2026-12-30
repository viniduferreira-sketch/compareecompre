import { useEffect, useState } from "react";
import { automaticLogoBackground, clearLogoMargins, peelUniformLogoFrames } from "./store-logo-artwork";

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
  const sourceCanvas = document.createElement("canvas");
  sourceCanvas.width = width;
  sourceCanvas.height = height;
  const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
  if (!sourceContext) throw new Error("Não foi possível analisar a logo.");
  sourceContext.drawImage(image, 0, 0, width, height);
  const imageData = sourceContext.getImageData(0, 0, width, height);
  const framed = peelUniformLogoFrames({ pixels: imageData.data, width, height });
  const background = automaticLogoBackground(framed.backgroundPixel);
  const { pixels, bounds } = clearLogoMargins(framed.pixels, framed.width, framed.height, framed.backgroundPixel);

  const cleanedCanvas = document.createElement("canvas");
  cleanedCanvas.width = framed.width;
  cleanedCanvas.height = framed.height;
  const cleanedContext = cleanedCanvas.getContext("2d");
  if (!cleanedContext) throw new Error("Não foi possível limpar a moldura da logo.");
  cleanedContext.putImageData(new ImageData(pixels, framed.width, framed.height), 0, 0);

  const output = document.createElement("canvas");
  output.width = Math.max(1, bounds.width);
  output.height = Math.max(1, bounds.height);
  const outputContext = output.getContext("2d");
  if (!outputContext) throw new Error("Não foi possível recortar a logo.");
  outputContext.drawImage(cleanedCanvas, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, output.width, output.height);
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
