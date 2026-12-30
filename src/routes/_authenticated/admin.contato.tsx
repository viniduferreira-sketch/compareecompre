import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { adminHead } from '@/components/admin/admin-shared';
import { listContactMessages } from '@/lib/contact.functions';

const messagesQuery = queryOptions({ queryKey: ['admin', 'contact-messages'], queryFn: () => listContactMessages() });

function Messages() {
  const { data } = useSuspenseQuery(messagesQuery);
  return <>
    <p className="mb-5 text-sm text-muted-foreground">Mensagens enviadas pelo formulário da página /contato, mais recentes primeiro (últimas 200).</p>
    {data.length === 0 ? <p className="text-sm">Nenhuma mensagem ainda.</p> : <ul className="space-y-3">{data.map(m => <li key={m.id} className="rounded-lg border border-border bg-card p-4"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{m.name} · <a className="text-primary underline" href={`mailto:${m.email}`}>{m.email}</a></strong><span className="text-muted-foreground">{new Date(m.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</span></div><p className="mt-2 whitespace-pre-wrap text-sm">{m.message}</p></li>)}</ul>}
  </>;
}

export const Route = createFileRoute('/_authenticated/admin/contato')({
  staticData: { sitemap: false },
  head: () => adminHead('Mensagens de contato', 'Mensagens privadas recebidas pelo formulário de contato.'),
  loader: ({ context }) => context.queryClient.ensureQueryData(messagesQuery),
  component: Messages,
});
