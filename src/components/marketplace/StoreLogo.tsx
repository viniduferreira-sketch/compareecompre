import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { cn } from "@/lib/utils";
import { officialStoreLogo } from "@/lib/store-logos";
import { publicStorePagesQuery, registeredStoreIdentity } from "@/lib/public-stores.queries";
import { useStoreLogoArtwork } from "@/lib/useStoreLogoArtwork";

export function StoreLogo({ store, logoUrl, backgroundColor, className, registryOnly = false, fallback }: {
  store: string;
  logoUrl?: string | null | undefined;
  /** A null value explicitly restores automatic detection; undefined reads the shared public registry. */
  backgroundColor?: string | null | undefined;
  className?: string;
  registryOnly?: boolean;
  fallback?: ReactNode;
}) {
  const official = registryOnly ? null : officialStoreLogo(store);
  const { data: identities } = useQuery({ ...publicStorePagesQuery(), enabled: !registryOnly });
  const registered = registryOnly ? null : registeredStoreIdentity(identities, store);
  const safe = (url: string | null | undefined): url is string => Boolean(url?.startsWith("https://") || /^\/(logos|__l5e)\/[a-zA-Z0-9_/.-]+$/.test(url ?? ""));
  const sources = [...new Set([...[registered?.logo_url, logoUrl].filter(safe), official?.url].filter((url): url is string => Boolean(url)))];
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const src = sources.find((url) => !failedUrls.includes(url));
  const artwork = useStoreLogoArtwork(src);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const img = ref.current;
    if (src && img && img.complete && img.naturalWidth === 0) setFailedUrls((urls) => [...urls, src]);
  }, [src, artwork]);
  const initials = store.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  const automaticBackground = backgroundColor === undefined ? registered?.logo_background_color ?? null : backgroundColor;
  const resolvedBackground = automaticBackground || artwork?.background || null;

  if (!src && fallback) return <>{fallback}</>;
  return (
    <span
      className={cn("inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-card text-[9px] font-extrabold text-foreground", className, !src && "bg-muted font-bold text-graphite")}
      style={resolvedBackground ? { backgroundColor: resolvedBackground } : undefined}
      data-logo-source={src}
      data-logo-background={resolvedBackground ?? "white"}
    >
      {src ? (
        <img
          ref={ref}
          src={artwork?.src ?? src}
          alt={`Logotipo de ${store}`}
          width={112}
          height={112}
          loading="lazy"
          decoding="async"
          className="h-[65%] w-[65%] max-h-[65%] max-w-[65%] shrink-0 object-contain"
          onError={() => setFailedUrls((urls) => [...urls, src])}
        />
      ) : (
        <span title={store} aria-label={`Loja ${store}`}>{initials}</span>
      )}
    </span>
  );
}
