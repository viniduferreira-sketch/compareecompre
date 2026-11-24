import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/marketplace/BrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { MIN_PASSWORD } from "@/lib/admin-accounts";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Definir senha | Compare e Compre" }, { name: "description", content: "Defina a senha de acesso ao painel do Compare e Compre." },
    { property: "og:title", content: "Definir senha | Compare e Compre" }, { property: "og:description", content: "Definição de senha para administradores." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex,nofollow" },
  ] }),
  component: ResetPassword,
});

function ResetPassword() {
  const [ready, setReady] = useState(false); const [password, setPassword] = useState(""); const [repeat, setRepeat] = useState("");
  const [error, setError] = useState(""); const [done, setDone] = useState(false); const [pending, setPending] = useState(false);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => { if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true); });
    void supabase.auth.getSession().then(({ data: s }) => { if (s.session) setReady(true); });
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    if (password.length < MIN_PASSWORD) return setError(`A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`);
    if (password !== repeat) return setError("As senhas não são iguais.");
    setPending(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setPending(false);
    if (updateError) setError("Não foi possível salvar a senha. Peça um novo link."); else setDone(true);
  }
  return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-foreground">
    <BrandLogo />
    <h1 className="mt-6 text-2xl font-semibold">Definir senha</h1>
    {done ? <p role="status" className="mt-6 text-sm">Senha salva. <Link to="/admin" className="text-primary hover:underline">Ir para o admin</Link></p>
      : !ready ? <p className="mt-6 text-sm text-muted-foreground">Abra esta página pelo link enviado ao seu e-mail. <Link to="/auth/criar-conta" className="text-primary hover:underline">Pedir novo link</Link></p>
      : <form className="mt-6 flex flex-col gap-3" onSubmit={submit}>
        <Input type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`Nova senha (mín. ${MIN_PASSWORD} caracteres)`} aria-label="Nova senha" className="h-11" />
        <Input type="password" autoComplete="new-password" required value={repeat} onChange={(e) => setRepeat(e.target.value)} placeholder="Repita a senha" aria-label="Repita a senha" className="h-11" />
        <Button type="submit" disabled={pending} className="h-11">Salvar senha</Button>
      </form>}
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
  </main>;
}
