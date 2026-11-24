import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { isValidAdminEmail, normalizeAdminEmail, safeOrigin } from "./admin-accounts";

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
    if (error) throw new Error(error.message.includes("dono") ? "O e-mail do dono não pode ser removido." : "Não foi possível remover o e-mail.");
    return { ok: true };
  });

/**
 * Public step of /auth/criar-conta. Always answers the same way, so it never reveals which e-mails are authorized.
 * Authorized new e-mails get a sign-up confirmation; authorized e-mails that already sign in with Google/Lovable get a set-password link.
 */
export const requestAdminPassword = createServerFn({ method: "POST" })
  .inputValidator((input: { email: string; password: string; origin: string }) => z.object({ email: emailSchema, password: z.string().min(8).max(72), origin: z.string().max(200) }).parse(input))
  .handler(async ({ data }) => {
    const origin = safeOrigin(data.origin);
    if (!origin) throw new Error("Endereço de retorno inválido.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const status = await supabaseAdmin.rpc("admin_signup_status", { _email: data.email });
    if (status.error) { console.error("admin signup status", status.error.message); throw new Error("Não foi possível continuar. Tente novamente."); }
    if (status.data === "denied") return { ok: true };
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const client = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
      global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } },
    });
    const result = status.data === "existing"
      ? await client.auth.resetPasswordForEmail(data.email, { redirectTo: `${origin}/reset-password` })
      : await client.auth.signUp({ email: data.email, password: data.password, options: { emailRedirectTo: `${origin}/auth-callback` } });
    if (result.error) { console.error("admin signup", result.error.message); throw new Error("Não foi possível enviar o e-mail agora. Tente de novo em alguns minutos."); }
    return { ok: true };
  });
