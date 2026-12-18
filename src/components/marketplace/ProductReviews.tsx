import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { ReviewStars } from './ReviewStars';
import {
  reviewSchema, reviewAverageLabel, reviewCountLabel, reviewDate, REVIEW_COMMENT_MAX, REVIEW_COMMENT_PLACEHOLDER, REVIEW_CONFIRMATION,
  REVIEW_NAME_MAX, REVIEW_PAGE_SIZE, REVIEW_SENT_MESSAGE, SOLVED_ANSWERS, SOLVED_OPTIONS, SOLVED_VALUES, type Solved,
} from '@/lib/product-reviews';
import { submitProductReview } from '@/lib/product-reviews.functions';
import { productReviewsQuery } from '@/lib/product-reviews.queries';

const ANSWERED_KEY = 'cc-review-answered';
const readAnswered = (): string[] => {
  try { const value: unknown = JSON.parse(window.localStorage.getItem(ANSWERED_KEY) ?? '[]'); return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []; }
  catch { return []; }
};
/** Remembers, in this browser only, that the visitor already answered the question for this product. */
const rememberAnswered = (id: string) => {
  try { window.localStorage.setItem(ANSWERED_KEY, JSON.stringify([...readAnswered().filter((v) => v !== id), id].slice(-300))); } catch { /* private mode: the card just comes back */ }
};

const empty = { rating: 0, solved: '' as Solved | '', comment: '', name: '', confirmed: false, website: '' };

/** Approved buyer reviews plus the "Você já comprou este produto?" question; new reviews wait for the administrator. */
export function ProductReviews({ productId, className }: { productId: string; className?: string }) {
  const { data } = useQuery(productReviewsQuery(productId));
  const client = useQueryClient();
  const send = useServerFn(submitProductReview);
  // null until the browser storage was read, so the question never flashes for someone who already answered.
  const [step, setStep] = useState<'ask' | 'form' | 'sent' | 'hidden' | null>(null);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [shown, setShown] = useState(REVIEW_PAGE_SIZE);
  useEffect(() => { setStep(readAnswered().includes(productId) ? 'hidden' : 'ask'); }, [productId]);

  const total = data?.total ?? 0;
  const reviews = data?.reviews ?? [];
  const asking = step === 'ask' || step === 'form' || step === 'sent';
  if (total === 0 && !asking) return null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = reviewSchema.safeParse({ productId, ...form });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Confira os campos.'); return; }
    setSending(true); setError(null);
    try {
      await send({ data: parsed.data });
      rememberAnswered(productId); setForm(empty); setStep('sent');
      void client.invalidateQueries({ queryKey: productReviewsQuery(productId).queryKey });
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível enviar.'); }
    finally { setSending(false); }
  }

  return <section aria-labelledby="avaliacoes-titulo" id="avaliacoes" className={cn('min-w-0 rounded-xl border border-border bg-card p-4', className)}>
    {total > 0 && data ? <>
      <h2 id="avaliacoes-titulo" className="font-display text-base font-semibold text-graphite">Avaliações de quem comprou</h2>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1" aria-label={`Nota média ${reviewAverageLabel(data.average ?? 0)} de 5, ${reviewCountLabel(total)}`}>
        <span className="font-display text-2xl font-bold text-foreground">{reviewAverageLabel(data.average ?? 0)}</span>
        <ReviewStars value={data.average ?? 0} size="size-5" />
        <span className="text-sm text-muted-foreground">{reviewCountLabel(total)}</span>
      </div>
      {data.solvedPercent !== null && <p className="mt-1 text-sm text-foreground"><strong>{data.solvedPercent}%</strong> disseram que o produto resolveu o que precisavam.</p>}
      <ol className="mt-4 space-y-3">{reviews.slice(0, shown).map((r) => <li key={r.id} className="rounded-lg border border-border p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><strong className="min-w-0 break-words text-sm">{r.author_name}</strong><time dateTime={r.created_at} className="text-xs text-muted-foreground">{reviewDate(r.created_at)}</time></div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1" aria-label={`${r.rating} de 5 estrelas. ${SOLVED_ANSWERS[r.solved]}`}>
          <ReviewStars value={r.rating} />
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">{SOLVED_ANSWERS[r.solved]}</span>
        </div>
        {r.comment && <p className="mt-2 whitespace-pre-line break-words text-sm leading-6">{r.comment}</p>}
      </li>)}</ol>
      {reviews.length > shown && <Button type="button" variant="outline" size="sm" className="mt-3 w-full" onClick={() => setShown((n) => n + REVIEW_PAGE_SIZE)}>Ver mais</Button>}
    </> : null}

    {asking && <div className={cn(total > 0 && 'mt-4 border-t border-border pt-4')}>
      {step === 'sent' ? <p role="status" className="rounded-md bg-primary/10 p-3 text-sm font-semibold text-primary">{REVIEW_SENT_MESSAGE}</p> : <>
        {total > 0
          ? <h3 className="font-display text-base font-semibold text-graphite">Você já comprou este produto?</h3>
          : <h2 id="avaliacoes-titulo" className="font-display text-base font-semibold text-graphite">Você já comprou este produto?</h2>}
        {step === 'ask' && <div className="mt-3 grid grid-cols-2 gap-2">
          <Button type="button" onClick={() => setStep('form')}>Sim, já comprei</Button>
          <Button type="button" variant="outline" onClick={() => { rememberAnswered(productId); setStep('hidden'); }}>Ainda não</Button>
        </div>}
        {step === 'form' && <form onSubmit={onSubmit} noValidate className="mt-3 space-y-4">
          <fieldset>
            <legend className="text-sm font-medium">Sua nota <span className="text-destructive" aria-hidden="true">*</span></legend>
            <div role="radiogroup" aria-label="Nota de 1 a 5 estrelas" className="mt-1.5 flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={form.rating === n} aria-label={n === 1 ? '1 estrela' : `${n} estrelas`} onClick={() => setForm({ ...form, rating: n })}
                className="flex size-11 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Star className={cn('size-7', n <= form.rating ? 'fill-brand text-brand' : 'text-brand/40')} strokeWidth={1.75} aria-hidden="true" />
              </button>)}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-medium">Ele resolveu o que você precisava? <span className="text-destructive" aria-hidden="true">*</span></legend>
            <div role="radiogroup" aria-label="Ele resolveu o que você precisava?" className="mt-1.5 grid grid-cols-3 gap-2">
              {SOLVED_VALUES.map((value) => <button key={value} type="button" role="radio" aria-checked={form.solved === value} onClick={() => setForm({ ...form, solved: value })}
                className={cn('min-h-11 rounded-md border px-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', form.solved === value ? 'border-primary bg-primary/10 text-primary' : 'border-border text-foreground hover:border-primary/50')}>
                {SOLVED_OPTIONS[value]}
              </button>)}
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="review-comment">Comentário (opcional)</Label>
            <Textarea id="review-comment" rows={4} value={form.comment} maxLength={REVIEW_COMMENT_MAX} placeholder={REVIEW_COMMENT_PLACEHOLDER} onChange={(e) => setForm({ ...form, comment: e.target.value })} aria-describedby="review-comment-count" />
            <p id="review-comment-count" className="text-right text-[11px] text-muted-foreground">{form.comment.length}/{REVIEW_COMMENT_MAX}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="review-name">Nome <span className="text-destructive" aria-hidden="true">*</span></Label>
            <Input id="review-name" value={form.name} maxLength={REVIEW_NAME_MAX} required autoComplete="name" onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="flex items-start gap-2">
            <input id="review-confirmed" type="checkbox" required checked={form.confirmed} onChange={(e) => setForm({ ...form, confirmed: e.target.checked })}
              className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            <label htmlFor="review-confirmed" className="text-xs leading-5 text-muted-foreground">{REVIEW_CONFIRMATION}</label>
          </div>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={sending}>{sending ? 'Enviando…' : 'Enviar avaliação'}</Button>
        </form>}
      </>}
    </div>}
  </section>;
}
