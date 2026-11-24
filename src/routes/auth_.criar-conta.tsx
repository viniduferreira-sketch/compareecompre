import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { BrandLogo } from "@/components/marketplace/BrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestAdminPassword } from "@/lib/admin-accounts.functions";
import { MIN_PASSWORD } from "@/lib/admin-accounts";

export const Route = createFileRoute("/auth_/criar-conta")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Criar senha do admin | Compare e Compre" }, { name: "description", content: "Crie a senha de acesso ao painel do Compare e Compre." },
    { property: "og:title", content: "Criar senha do admin | Compare e Compre" }, { property: "og:description", content: "Criação de senha para administradores autorizados." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex,nofollow" },
  ] }),
  component: CreateAccount,
});

function CreateAccount() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [repeat, setRepeat] = useState("");
  const [error, setError] = useState(""); const [done, setDone] = useState(false); const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    if (password.length < MIN_PASSWORD) return setError(`A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`);
    if (password !== repeat) return setError("As senhas não são iguais.");
    setPending(true);
    try { await requestAdminPassword({ data: { email, password, origin: window.location.origin } }); setDone(true); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível continuar."); }
    finally { setPending(false); }
  }
  return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-foreground">
    <BrandLogo />
    <h1 className="mt-6 text-2xl font-semibold">Criar senha do admin</h1>
    {done ? <p role="status" className="mt-6 text-sm">Se este e-mail estiver na lista de administradores, enviamos uma mensagem para ele. Abra o link do e-mail para confirmar. Se você já entrava com Google ou Lovable, o link leva para definir a senha.</p> : <>
      <p className="mt-2 text-sm text-muted-foreground">Funciona só para e-mails autorizados pelo dono do site.</p>
      <form className="mt-6 flex flex-col gap-3" onSubmit={submit}>
        <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" aria-label="E-mail" className="h-11" />
        <Input type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`Senha (mín. ${MIN_PASSWORD} caracteres)`} aria-label="Senha" className="h-11" />
        <Input type="password" autoComplete="new-password" required value={repeat} onChange={(e) => setRepeat(e.target.value)} placeholder="Repita a senha" aria-label="Repita a senha" className="h-11" />
        <Button type="submit" disabled={pending} className="h-11">Continuar</Button>
      </form></>}
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    <p className="mt-6 text-sm"><Link to="/auth" className="text-primary hover:underline">Voltar para o login</Link></p>
  </main>;
}
