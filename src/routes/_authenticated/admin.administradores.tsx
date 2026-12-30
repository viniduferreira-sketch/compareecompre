import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { adminHead } from "@/components/admin/admin-shared";
import { AdminAction } from "@/components/admin/AdminAction";
import { Input } from "@/components/ui/input";
import { addAdmin, listAdmins, removeAdmin } from "@/lib/admin-accounts.functions";
import { isValidAdminEmail } from "@/lib/admin-accounts";

const adminsQuery = queryOptions({ queryKey: ["admin", "admins"], queryFn: () => listAdmins() });

function Admins() {
  const { data } = useSuspenseQuery(adminsQuery);
  const client = useQueryClient();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const refresh = () => client.invalidateQueries({ queryKey: ["admin", "admins"] });
  async function run(action: () => Promise<unknown>, ok: string) {
    setMessage("");
    try { await action(); setMessage(ok); await refresh(); } catch (e) { setMessage(e instanceof Error ? e.message : "Falhou."); }
  }
  return <>
    <p className="mb-5 text-sm text-muted-foreground">O admin só aceita entrada com Google, e só para as contas desta lista. Adicione o e-mail da conta Google; a pessoa entra em /auth com essa conta. Remover tira o acesso na hora. Não é possível remover a própria conta nem o último administrador.</p>
    <form className="mb-6 flex flex-wrap gap-2" onSubmit={(e) => e.preventDefault()}>
      <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@exemplo.com" className="max-w-sm" aria-label="Novo e-mail administrador" />
      <AdminAction writes disabled={!isValidAdminEmail(email)} description={`Autoriza ${email} a entrar no admin.`} onClick={() => run(async () => { await addAdmin({ data: { email } }); setEmail(""); }, "E-mail adicionado.")}>Adicionar</AdminAction>
    </form>
    {message && <p role="status" className="mb-4 text-sm">{message}</p>}
    <div className="overflow-x-auto rounded-lg border border-border"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-3 py-2">E-mail</th><th className="px-3 py-2">Situação</th><th className="px-3 py-2">Adicionado em</th><th className="px-3 py-2"></th></tr></thead>
      <tbody>{data.map((row) => <tr key={row.email} className="border-t border-border">
        <td className="px-3 py-2 break-all">{row.email}{row.is_owner && <span className="ml-2 rounded bg-muted px-2 py-0.5 text-xs">Dono</span>}</td>
        <td className="px-3 py-2">{row.has_account ? "Já tem conta" : "Ainda não criou conta"}</td>
        <td className="px-3 py-2">{new Date(row.created_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
        <td className="px-3 py-2 text-right">{!row.is_owner && <AdminAction writes variant="outline" description={`Remove ${row.email} da lista e tira o acesso ao admin imediatamente.`} onClick={() => run(() => removeAdmin({ data: { email: row.email } }), "E-mail removido.")}>Remover</AdminAction>}</td>
      </tr>)}</tbody></table></div>
  </>;
}

export const Route = createFileRoute("/_authenticated/admin/administradores")({
  staticData: { sitemap: false },
  head: () => adminHead("Administradores", "Lista privada de e-mails autorizados ao admin."),
  loader: ({ context }) => context.queryClient.ensureQueryData(adminsQuery),
  component: Admins,
});
