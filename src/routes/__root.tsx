import { pageAllowsAds } from "@/lib/ad-pages";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { couponsAvailableQuery } from "@/lib/coupons.queries";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { recordTelegramVisit } from "@/lib/telegram-visit";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import { CookieConsent } from "@/components/marketplace/CookieConsent";
import { CompareBar } from "@/components/marketplace/CompareControls";
import consentDefaults from "@/lib/consent-defaults.js?raw";
import { deferAuthWork } from "@/lib/auth-confirmation";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">This page didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: ({ matches }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Compare e Compre | Preços e ofertas no Brasil" },
      {
        name: "description",
        content:
          "Compare preços e ofertas de lojas parceiras no Brasil. Confira a loja de origem de cada produto e acesse seu site para concluir a compra.",
      },
      { name: "author", content: "Compare e Compre" },
      { name: "google-site-verification", content: "qTf2cTMkU4LUCRYiH1fddjNLL2PoiQdLVQoXHDViUXM" },
      { property: "og:title", content: "Compare e Compre | Preços e ofertas no Brasil" },
      {
        property: "og:description",
        content:
          "Compare preços e ofertas de lojas parceiras no Brasil. Confira a loja de origem de cada produto e acesse seu site para concluir a compra.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png", sizes: "64x64" },
      { rel: "icon", href: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { rel: "icon", href: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
    scripts: [
      { children: consentDefaults },
      { src: "https://www.dwin1.com/pub.332305.min.js", async: true },
      // AdSense only on pages with our own text (src/lib/ad-pages.ts).
      ...(pageAllowsAds(matches[matches.length - 1]?.pathname ?? "/")
        ? [{ src: "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1986579833464428", async: true, crossOrigin: "anonymous" as const }]
        : []),
    ],
  }),
  // Tells the header, in the first HTML, whether the Cupons link has anything to show.
  loader: ({ context }) => context.queryClient.ensureQueryData(couponsAvailableQuery).catch(() => false),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
        <meta name="google-site-verification" content="IihKhiCVdfCHgDX6Obd3LLMKrX4B-tSHXsyLHftcNN0" />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    const pending = new Set<() => void>();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (!["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) return;
      const cancel = deferAuthWork(async () => {
        pending.delete(cancel);
        await Promise.all([router.invalidate(), ...(event !== "SIGNED_OUT" ? [queryClient.invalidateQueries()] : [])]);
      });
      pending.add(cancel);
    });
    return () => {
      data.subscription.unsubscribe();
      pending.forEach((cancel) => cancel());
    };
  }, [router, queryClient]);
  // Landing from a Telegram post: one anonymous visit per page load.
  useEffect(() => {
    recordTelegramVisit();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <CompareBar />
      <CookieConsent />
      <Toaster position="top-right" richColors />
    </QueryClientProvider>
  );
}
