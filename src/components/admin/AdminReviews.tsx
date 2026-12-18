import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ReviewStars } from '@/components/marketplace/ReviewStars';
import { useAdminConfirmation } from './AdminAction';
import { SOLVED_ANSWERS, type AdminReview } from '@/lib/product-reviews';
import { approveProductReview, deleteProductReview } from '@/lib/product-reviews.functions';
import { adminReviewsQuery } from '@/lib/product-reviews.queries';

const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

function ReviewRow({ review, done }: { review: AdminReview; done: () => Promise<void> }) {
  const confirm = useAdminConfirmation();
  const approve = useServerFn(approveProductReview), remove = useServerFn(deleteProductReview);
  const [busy, setBusy] = useState(false);
  async function run(question: string, action: () => Promise<unknown>, success: string) {
    if (!await confirm(question)) return;
    setBusy(true);
    try { await action(); await done(); toast.success(success); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Não foi possível executar a ação.'); }
    finally { setBusy(false); }
  }
  const shared = review.product_key.startsWith('ean:');
  return <li className="rounded-lg border border-border bg-card p-4">
    <p className="text-xs text-muted-foreground">Produto: <Link to="/produto/$id" params={{ id: review.object_id }} hash="avaliacoes" target="_blank" className="font-semibold text-primary underline">{review.product_title || review.object_id}</Link> <span className="break-all">(/produto/{review.object_id})</span></p>
    <p className="mt-1 text-xs text-muted-foreground">{shared ? `Vale para todas as páginas do EAN ${review.product_key.slice(4)}.` : 'Vale só para esta página (produto sem EAN, kit ou combo).'}</p>
    <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm"><strong className="min-w-0 break-words">{review.author_name}</strong><span className="text-muted-foreground">{when(review.created_at)}</span></div>
    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm"><ReviewStars value={review.rating} /><span>{review.rating} de 5</span><span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">{SOLVED_ANSWERS[review.solved]}</span></div>
    {review.comment ? <p className="mt-2 whitespace-pre-wrap break-words text-sm">{review.comment}</p> : <p className="mt-2 text-sm text-muted-foreground">Sem comentário.</p>}
    <div className="mt-3 flex flex-wrap gap-2">
      {review.status === 'pending' && <Button size="sm" disabled={busy} onClick={() => run('Aprovar esta avaliação? Ela aparece na página do produto imediatamente.', () => approve({ data: { id: review.id } }), 'Avaliação aprovada.')}>Aprovar</Button>}
      <Button size="sm" variant="destructive" disabled={busy} onClick={() => run('Excluir esta avaliação de vez? Ela some do site e não dá para recuperar.', () => remove({ data: { id: review.id } }), 'Avaliação excluída.')}>Excluir</Button>
    </div>
  </li>;
}

export function AdminReviews({ status }: { status: 'pending' | 'approved' }) {
  const { data } = useSuspenseQuery(adminReviewsQuery(status));
  const client = useQueryClient();
  const done = async () => { await client.invalidateQueries({ queryKey: ['admin', 'product-reviews'] }); await client.invalidateQueries({ queryKey: ['product-reviews'] }); };
  const tab = (value: 'pending' | 'approved', label: string, count: number) => <Button asChild size="sm" variant={status === value ? 'default' : 'outline'}><Link to="/admin/avaliacoes" search={value === 'approved' ? { status: 'aprovadas' } : {}} aria-current={status === value ? 'page' : undefined}>{label} ({count})</Link></Button>;
  return <>
    <p className="mb-4 max-w-3xl text-sm text-muted-foreground">Avaliações enviadas por visitantes nas páginas de produto. Uma avaliação só aparece no site depois de aprovada; nenhum e-mail é pedido nem guardado. Toda ação pede confirmação e vale imediatamente no site.</p>
    <div className="mb-5 flex flex-wrap gap-2" role="navigation" aria-label="Filtrar por situação">{tab('pending', 'Pendentes', data.pending)}{tab('approved', 'Aprovadas', data.approved)}</div>
    {data.reviews.length === 0 ? <p className="text-sm">{status === 'pending' ? 'Nenhuma avaliação aguardando aprovação.' : 'Nenhuma avaliação aprovada ainda.'}</p> : <ul className="space-y-3">{data.reviews.map((r) => <ReviewRow key={r.id} review={r} done={done} />)}</ul>}
    {data.reviews.length === 200 && <p className="mt-4 text-xs text-muted-foreground">Mostrando as 200 mais recentes.</p>}
  </>;
}
