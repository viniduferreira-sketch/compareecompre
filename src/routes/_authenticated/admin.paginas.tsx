import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { adminHead } from '@/components/admin/admin-shared';
import { AdminAction } from '@/components/admin/AdminAction';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { listEditorialPagesAdmin, saveEditorial } from '@/lib/page-editorial.functions';
import { countEditorialWords, EDITORIAL_MIN_WORDS } from '@/lib/page-editorial';
import type { EditorialPage } from '@/lib/editorial-pages.server';

const pagesQuery = queryOptions({ queryKey: ['admin', 'editorial-pages'], queryFn: () => listEditorialPagesAdmin() });
const TYPE_LABEL = { categoria: 'Categoria', subcategoria: 'Subcategoria', loja: 'Loja' } as const;

function Editor({ page, onDone }: { page: EditorialPage; onDone: () => void }) {
  const [text, setText] = useState(page.content);
  const client = useQueryClient();
  const words = countEditorialWords(text);
  return <div className="space-y-3 bg-muted/30 p-4">
    <p className="text-xs text-muted-foreground">Markdown: ## título, **negrito**, - lista, [texto](/link). Aparece acima da lista de produtos. Com {EDITORIAL_MIN_WORDS}+ palavras a página volta a ser indexada e entra no sitemap (o sitemap se atualiza em até 1 hora).</p>
    <Textarea rows={14} value={text} onChange={e => setText(e.target.value)} maxLength={50000} aria-label={`Texto editorial de ${page.label}`} />
    <p className={`text-sm font-semibold ${words >= EDITORIAL_MIN_WORDS ? 'text-primary' : 'text-muted-foreground'}`}>{words} palavras {words >= EDITORIAL_MIN_WORDS ? '— será indexada' : `— faltam ${EDITORIAL_MIN_WORDS - words} para indexar`}</p>
    <div className="flex flex-wrap gap-3">
      <AdminAction writes description={text.trim() ? `Salva o texto editorial de ${page.label} (${words} palavras).` : `Apaga o texto editorial de ${page.label}; a página fica noindex.`} onClick={async () => { await saveEditorial({ data: { type: page.type, key: page.key, content: text } }); await client.invalidateQueries({ queryKey: ['admin', 'editorial-pages'] }); await client.invalidateQueries({ queryKey: ['page-editorial'] }); onDone(); }}>Salvar texto</AdminAction>
      <Button variant="ghost" onClick={onDone}>Fechar</Button>
    </div>
  </div>;
}

function Pages() {
  const { data } = useSuspenseQuery(pagesQuery);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const rows = useMemo(() => data.filter(p => p.label.toLowerCase().includes(filter.toLowerCase())), [data, filter]);
  const indexed = data.filter(p => p.indexable).length;
  return <>
    <p className="mb-4 text-sm text-muted-foreground">Categorias, subcategorias e lojas, ordenadas pelas que têm mais produtos. Sem texto editorial de {EDITORIAL_MIN_WORDS} palavras, a página continua visível para visitantes mas fica “noindex, follow” e fora do sitemap. Indexadas agora: <strong>{indexed}</strong> de {data.length}.</p>
    <Input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Filtrar por nome" className="mb-4 max-w-sm" aria-label="Filtrar páginas" />
    <div className="overflow-x-auto rounded-lg border border-border"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-3 py-2">Página</th><th className="px-3 py-2">Tipo</th><th className="px-3 py-2 text-right">Produtos</th><th className="px-3 py-2">Tem texto editorial / indexada</th><th className="px-3 py-2"></th></tr></thead>
      <tbody>{rows.map(p => { const id = `${p.type}:${p.key}`; return [
        <tr key={id} className="border-t border-border">
          <td className="px-3 py-2"><a href={p.path} target="_blank" rel="noreferrer" className="text-primary underline">{p.label}</a></td>
          <td className="px-3 py-2">{TYPE_LABEL[p.type]}</td>
          <td className="px-3 py-2 text-right tabular-nums">{p.products.toLocaleString('pt-BR')}</td>
          <td className="px-3 py-2">{p.words ? `Sim (${p.words} palavras)` : 'Não'} / {p.indexable ? <span className="font-semibold text-primary">Indexada</span> : 'noindex'}</td>
          <td className="px-3 py-2 text-right"><Button size="sm" variant="outline" onClick={() => setOpen(open === id ? null : id)}>{open === id ? 'Fechar' : 'Editar texto'}</Button></td>
        </tr>,
        open === id && <tr key={id + ':e'}><td colSpan={5}><Editor page={p} onDone={() => setOpen(null)} /></td></tr>,
      ]; })}</tbody></table></div>
  </>;
}

export const Route = createFileRoute('/_authenticated/admin/paginas')({
  staticData: { sitemap: false },
  head: () => adminHead('Textos das páginas', 'Texto editorial e indexação das páginas de categoria e loja.'),
  loader: ({ context }) => context.queryClient.ensureQueryData(pagesQuery),
  component: Pages,
});
