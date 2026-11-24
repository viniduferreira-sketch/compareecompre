import { createFileRoute } from "@tanstack/react-router";
import { BrandLogo } from "@/components/marketplace/BrandLogo";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import "@lovable.dev/cloud-auth-js/styles.css";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Acesso administrativo | Compare e Compre" }, { name: "description", content: "Entrada segura para administrar o catálogo Compare e Compre." },
    { property: "og:title", content: "Acesso administrativo | Compare e Compre" }, { property: "og:description", content: "Entrada segura do administrador do Compare e Compre." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex,nofollow" },
  ] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = Route.useNavigate();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function login(provider: "google" | "lovable") {
    setError(""); setPending(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth-callback` });
      if (result.error) throw result.error;
      if (result.redirected) return;
      await navigate({ to: "/auth-callback" });
    } catch { setError("Não foi possível entrar. Tente novamente."); }
    finally { setPending(false); }
  }
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  async function loginWithPassword(event: React.FormEvent) {
    event.preventDefault(); setError(""); setPending(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (signInError) { setError(signInError.message.includes("not confirmed") ? "Confirme seu e-mail pelo link que enviamos antes de entrar." : "E-mail ou senha incorretos."); return; }
      await navigate({ to: "/auth-callback" });
    } catch { setError("Não foi possível entrar. Tente novamente."); }
    finally { setPending(false); }
  }
  return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-foreground">
    <BrandLogo />
    <h1 className="mt-6 text-2xl font-semibold">Acesso administrativo</h1>
    <div className="mt-8 flex flex-col gap-3">
      <Button disabled={pending} variant="outline" className="google-sign-in h-11" onClick={() => login("google")}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Entrar com Google
      </Button>
      <Button disabled={pending} className="lovable-auth-button h-11" onClick={() => login("lovable")}>Sign in with Lovable</Button>
    </div>
    <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />ou com e-mail e senha<span className="h-px flex-1 bg-border" /></div>
    <form className="flex flex-col gap-3" onSubmit={loginWithPassword}>
      <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" aria-label="E-mail" className="h-11" />
      <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Senha" aria-label="Senha" className="h-11" />
      <Button type="submit" disabled={pending} className="h-11">Entrar com e-mail</Button>
    </form>
    <p className="mt-4 text-sm text-muted-foreground"><Link to="/auth/criar-conta" className="text-primary underline-offset-4 hover:underline">Criar ou redefinir senha</Link> (só para e-mails autorizados)</p>
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
  </main>;
}