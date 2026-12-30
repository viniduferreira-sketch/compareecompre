import { Package } from "lucide-react";
import { useEffect, useRef, useState, type ImgHTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Smallest photo side accepted on screen; smaller pictures are partner "no photo" icons (Awin noimage.gif is 70x70). */
export const MIN_PHOTO_SIDE = 100;
const unusable = (img: HTMLImageElement) => img.naturalWidth < MIN_PHOTO_SIDE || img.naturalHeight < MIN_PHOTO_SIDE;

/** Product photo that swaps a missing, broken or tiny picture for a placeholder (never the browser's broken icon). */
export function ProductImage({ src, alt, className, placeholderClassName, onUnavailable, fallback, onLoad, ...rest }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src?: string | null | undefined; placeholderClassName?: string | undefined;onUnavailable?:()=>void; fallback?: ReactNode }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // Errors fired before hydration never reach onError, so re-check the already-loaded element.
  useEffect(() => {
    const img = ref.current;
    const bad = Boolean(img && img.complete && unusable(img));
    setFailed(bad);
    if(!src || bad)onUnavailable?.();
  }, [src]);
  if (!src || failed) {
    if (fallback) return <>{fallback}</>;
    return (
      <span role="img" aria-label={alt ? `Imagem indisponível: ${alt}` : "Imagem indisponível"} className={cn("flex size-full items-center justify-center rounded-md bg-muted", placeholderClassName)}>
        <Package className="size-1/3 max-h-16 max-w-16 text-muted-foreground/70" strokeWidth={1.5} aria-hidden />
      </span>
    );
  }
  return <img ref={ref} src={src} alt={alt} className={className} onError={() => {setFailed(true);onUnavailable?.();}} onLoad={(event) => { if (unusable(event.currentTarget)) { setFailed(true); onUnavailable?.(); } onLoad?.(event); }} {...rest} />;
}
