import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AuthConfirmationTimeout, authErrorCode, confirmAuthUser, logAuthConfirmationError } from "@/lib/auth-confirmation";

export const Route = createFileRoute("/auth-callback")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Confirmando acesso | Compare e Compre" }, { name: "description", content: "Confirmação segura do acesso administrativo Compare e Compre." },
    { property: "og:title", content: "Confirmando acesso | Compare e Compre" }, { property: "og:description", content: "Confirmação do acesso administrativo." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex,nofollow" },
  ] }),
  component: Callback,
});
function Callback() {
  const navigate = Route.useNavigate();
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function confirm() {
      try {
        await confirmAuthUser(() => supabase.auth.getUser(), controller.signal);
        if (!controller.signal.aborted) await navigate({ to: "/admin", replace: true });
      } catch (cause) {
        if (controller.signal.aborted) return;
        logAuthConfirmationError(cause);
        setCode(authErrorCode(cause));
        setError(cause instanceof AuthConfirmationTimeout
          ? "A confirmação demorou mais que o esperado. Tente novamente ou volte ao login."
          : "Não foi possível verificar sua sessão. Tente novamente ou volte ao login para entrar de novo.");
      }
    }
    void confirm();
    return () => controller.abort();
  }, [navigate, attempt]);
  return <main className="mx-auto max-w-md px-6 py-20 text-foreground">
    <h1 className="text-xl font-semibold">{error ? "Não foi possível confirmar o acesso" : "Confirmando acesso…"}</h1>
    {error && <><p role="alert" className="mt-4 text-sm text-destructive">{error}</p>
      <p className="mt-2 text-xs text-muted-foreground">Código do erro: {code}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Tentar novamente</Button>
        <Button asChild variant="outline"><Link to="/auth">Voltar ao login</Link></Button>
      </div></>}
  </main>;
}