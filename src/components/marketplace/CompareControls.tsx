import { Link, useRouterState } from '@tanstack/react-router';
import { ArrowLeftRight, Check, X } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ProductImage } from '@/components/marketplace/ProductImage';
import { cn } from '@/lib/utils';
import { COMPARE_BLOCK_MESSAGES, COMPARE_LIMIT, compareBlockReason, compareTypeOf, manufacturerCodes } from '@/lib/compare-products';
import { addToCompare, clearCompare, removeFromCompare, useCompareTray, type CompareTrayInput } from '@/lib/compare-tray';

/** "Comparar" toggle for phones, TVs, notebooks and the listed appliances; renders nothing for other products. */
export function CompareToggle({ product, className, size = 'card' }: { product: CompareTrayInput; className?: string; size?: 'card' | 'page' }) {
  const tray = useCompareTray();
  if (!compareTypeOf(product.title)) return null;
  const selected = tray.some(item => item.id === product.id);
  const onClick = (event: React.MouseEvent) => {
    event.preventDefault(); event.stopPropagation();
    if (selected) { removeFromCompare(product.id); return; }
    const reason = addToCompare(product);
    if (!reason) return;
    toast.error(COMPARE_BLOCK_MESSAGES[reason], reason === 'type' || reason === 'model'
      ? { action: { label: 'Começar nova comparação', onClick: () => { addToCompare(product, true); } } } : undefined);
  };
  return (
    <Button type="button" variant={selected ? 'secondary' : 'outline'} size="sm" aria-pressed={selected} onClick={onClick}
      className={cn(size === 'page' ? 'h-8 rounded-full px-3 text-xs' : 'h-8 w-full text-xs', className)}>
      {selected ? <Check className="size-3.5" /> : <ArrowLeftRight className="size-3.5" />} {selected ? 'Na comparação' : 'Comparar'}
    </Button>
  );
}

/** Link from an alternative card that opens the comparison with the product being viewed. */
export function CompareWithLink({ current, other }: { current: { id: string; title: string }; other: { id: string; title: string } }) {
  const identity = (p: { id: string; title: string }) => ({ ...p, type: compareTypeOf(p.title), codes: manufacturerCodes(p.title) });
  if (!identity(current).type || compareBlockReason([identity(current)], identity(other))) return null;
  return (
    <Button asChild variant="outline" size="sm" className="h-8 w-full text-xs">
      <Link to="/comparar" search={{ ids: `${current.id},${other.id}` }}><ArrowLeftRight className="size-3.5" /> Comparar com este produto</Link>
    </Button>
  );
}

/** Fixed bottom bar with the chosen products (up to three) and "Comparar agora". */
export function CompareBar() {
  const tray = useCompareTray();
  const path = useRouterState({ select: state => state.location.pathname });
  if (!tray.length || path.startsWith('/comparar') || path.startsWith('/admin') || path.startsWith('/auth')) return null;
  return (
    <>
      <div aria-hidden className="h-20" />
      <section aria-label="Produtos para comparar" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 shadow-lg backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <p className="hidden shrink-0 text-xs font-semibold text-muted-foreground sm:block">Comparar ({tray.length}/{COMPARE_LIMIT})</p>
          <ul className="flex min-w-0 flex-1 gap-2">
            {tray.map(item => (
              <li key={item.id} className="relative flex min-w-0 max-w-[220px] flex-1 items-center gap-2 rounded-lg border border-border bg-background p-1.5 pr-7">
                <div className="size-10 shrink-0"><ProductImage src={item.imageUrl} alt={item.title} className="size-10 object-contain" /></div>
                <span className="hidden min-w-0 truncate text-xs text-foreground md:block">{item.title}</span>
                <button type="button" onClick={() => removeFromCompare(item.id)} aria-label={`Remover ${item.title} da comparação`}
                  className="absolute right-1 top-1 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-3.5" /></button>
              </li>
            ))}
          </ul>
          <div className="flex shrink-0 items-center gap-2">
            <Button type="button" variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={clearCompare}>Limpar</Button>
            {tray.length >= 2 ? (
              <Button asChild size="sm"><Link to="/comparar" search={{ ids: tray.map(item => item.id).join(',') }}>Comparar agora</Link></Button>
            ) : (
              <Button size="sm" disabled title="Escolha pelo menos 2 produtos">Comparar agora</Button>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
