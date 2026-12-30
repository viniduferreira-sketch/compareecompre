import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const contactSchema = z.object({
  name: z.string().trim().min(1, 'Informe seu nome.').max(100, 'Nome muito longo.'),
  email: z.string().trim().email('E-mail inválido.').max(255),
  message: z.string().trim().min(5, 'Escreva sua mensagem.').max(2000, 'Mensagem muito longa (máx. 2000 caracteres).'),
  website: z.string().max(0).optional(),
});

/** Public contact form: validated, stored privately; visitors can never read messages back. */
export const submitContact = createServerFn({ method: 'POST' }).inputValidator((i: z.input<typeof contactSchema>) => contactSchema.parse(i)).handler(async ({ data }) => {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error } = await supabaseAdmin.from('contact_messages').insert({ name: data.name, email: data.email.toLowerCase(), message: data.message });
  if (error) throw new Error('Não foi possível enviar sua mensagem agora. Tente de novo ou escreva para contato@compareecompre.com.');
  return { ok: true };
});

export const listContactMessages = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  setResponseHeader('Cache-Control', 'no-store');
  const { data, error } = await context.supabase.from('contact_messages').select('id,name,email,message,created_at').order('created_at', { ascending: false }).limit(200);
  if (error) throw new Error('Não foi possível ler as mensagens.');
  return data ?? [];
});
