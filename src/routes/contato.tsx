import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { InstitutionalPage } from '@/components/marketplace/InstitutionalPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { contactSchema, submitContact } from '@/lib/contact.functions';

const TITLE = 'Fale conosco | Compare e Compre';
const DESCRIPTION = 'Fale com o Compare e Compre: dúvidas sobre ofertas, preços errados, lojas parceiras ou parcerias. Escreva para contato@compareecompre.com ou use o formulário.';

export const Route = createFileRoute('/contato')({
  staticData: { sitemap: true },
  head: () => ({ meta: [{ title: TITLE }, { name: 'description', content: DESCRIPTION }, { property: 'og:title', content: TITLE }, { property: 'og:description', content: DESCRIPTION }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }], links: [{ rel: 'canonical', href: 'https://compareecompre.com/contato' }] }),
  component: ContactPage,
});

function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', message: '', website: '' });
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = contactSchema.safeParse(form);
    if (!parsed.success) { setStatus({ ok: false, text: parsed.error.issues[0]?.message ?? 'Confira os campos.' }); return; }
    setSending(true); setStatus(null);
    try { await submitContact({ data: parsed.data }); setForm({ name: '', email: '', message: '', website: '' }); setStatus({ ok: true, text: 'Mensagem enviada. Obrigado pelo contato!' }); }
    catch (err) { setStatus({ ok: false, text: err instanceof Error ? err.message : 'Não foi possível enviar.' }); }
    finally { setSending(false); }
  }
  return <InstitutionalPage title="Fale conosco" description="Dúvidas, preço errado ou proposta de parceria? Escreva para a gente.">
    <section><p>Você pode escrever diretamente para <a href="mailto:contato@compareecompre.com" className="text-primary underline">contato@compareecompre.com</a> ou usar o formulário abaixo. Se encontrou um preço diferente na loja, informe o produto e a loja para verificarmos.</p></section>
    <form onSubmit={onSubmit} className="not-prose mt-6 max-w-xl space-y-4" noValidate>
      <div className="space-y-1.5"><Label htmlFor="c-name">Nome</Label><Input id="c-name" value={form.name} onChange={set('name')} maxLength={100} required autoComplete="name" /></div>
      <div className="space-y-1.5"><Label htmlFor="c-email">E-mail</Label><Input id="c-email" type="email" value={form.email} onChange={set('email')} maxLength={255} required autoComplete="email" /></div>
      <div className="space-y-1.5"><Label htmlFor="c-message">Mensagem</Label><Textarea id="c-message" rows={6} value={form.message} onChange={set('message')} maxLength={2000} required /></div>
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={set('website')} name="website" />
      <Button type="submit" disabled={sending}>{sending ? 'Enviando…' : 'Enviar mensagem'}</Button>
      {status && <p role="status" className={status.ok ? 'text-sm text-primary' : 'text-sm text-destructive'}>{status.text}</p>}
    </form>
  </InstitutionalPage>;
}
