import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { logAuthConfirmationError } from "@/lib/auth-confirmation";

const AUTH_CHECK_TIMEOUT_MS = 10000;

async function getCurrentUser() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("auth-check-timeout")), AUTH_CHECK_TIMEOUT_MS);
  });
  try {
    const { data, error } = await Promise.race([supabase.auth.getUser(), timeout]);
    if (error) { logAuthConfirmationError(error); return null; }
    return data.user;
  } catch (error) {
    logAuthConfirmationError(error);
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  staticData: { sitemap: false },
  // Admin and article previews: never for search engines (the server also sends X-Robots-Tag for these paths).
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  beforeLoad: async () => {
    const user = await getCurrentUser();
    if (!user) throw redirect({ to: "/auth" });
    return { user };
  },
  pendingComponent: () => (
    <main className="flex min-h-screen items-center justify-center text-foreground">
      <p className="text-sm text-muted-foreground">Verificando acesso…</p>
    </main>
  ),
  component: () => <Outlet />,
});
