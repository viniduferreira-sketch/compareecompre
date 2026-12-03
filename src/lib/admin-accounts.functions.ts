import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isValidAdminEmail, normalizeAdminEmail } from "./admin-accounts";

const emailSchema = z.string().trim().max(254).refine(isValidAdminEmail, "E-mail inválido.").transform(normalizeAdminEmail);

export const listAdmins = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  setResponseHeader("Cache-Control", "no-store");
  const { data, error } = await context.supabase.rpc("admin_list_admins");
  if (error) throw new Error("Não foi possível ler a lista de administradores.");
  return data ?? [];
});

export const addAdmin = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string }) => z.object({ email: emailSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_add_admin", { _email: data.email });
    if (error) throw new Error(error.message.includes("inválido") ? "E-mail inválido." : "Não foi possível adicionar o e-mail.");
    return { ok: true };
  });

export const removeAdmin = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string }) => z.object({ email: emailSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_remove_admin", { _email: data.email });
    if (error) throw new Error(/própria|dono|último/.test(error.message) ? error.message : "Não foi possível remover o e-mail.");
    return { ok: true };
  });
