import { useRef, useState, type FormEvent } from 'react';
import { keepPreviousData, useQuery, type UseQueryOptions } from '@tanstack/react-query';
import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import type { CategorySearch } from '@/lib/category-pages';
import { departmentLabel } from '@/lib/departments';
import { activeFilterCount, applyListingChange, groupTypesByDepartment, sameListingSearch, TYPE_FILTER_VISIBLE, type FacetCount, type ListingChange, type ListingFacets, type ListingSelection, type TypeRef } from '@/lib/listing-search';
export type { ListingChange } from '@/lib/listing-search';

const count = (value: number) => <span className="text-xs tabular-nums text-muted-foreground">({value.toLocaleString('pt-BR')})</span>;
const sameType = (a: TypeRef, b: TypeRef) => a.department === b.department && a.type === b.type;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="border-b border-border pb-5"><h3 className="mb-2.5 text-sm font-bold">{title}</h3>{children}</section>;
}
function Check({ checked, label, results, onChange }: { checked: boolean; label: string; results: number; onChange: () => void }) {
  return <label className="flex min-h-8 cursor-pointer items-center gap-2 text-sm text-foreground">
    <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={checked} onChange={onChange} />
    <span className="min-w-0 flex-1 truncate">{label}</span>{count(results)}
  </label>;
}
function MoreButton({ open, total, onClick }: { open: boolean; total: number; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="mt-2 min-h-8 text-sm font-semibold text-primary underline-offset-2 hover:underline">{open ? 'Ver menos' : `Ver todos (${total})`}</button>;
}

/** Top values first; chosen values stay visible even outside the top so they can be removed. */
function useTop<T>(items: T[], isChosen: (item: T) => boolean) {
  const [open, setOpen] = useState(false);
  const visible = open ? items : items.filter((item, index) => index < TYPE_FILTER_VISIBLE || isChosen(item));
  return { open, setOpen, visible, more: items.length > TYPE_FILTER_VISIBLE };
}

function TypeFilter({ facets, selection, grouped, onChange }: { facets: ListingFacets; selection: ListingSelection; grouped: boolean; onChange: (change: ListingChange) => void }) {
  const chosen = (t: TypeRef) => selection.types.some(s => sameType(s, t));
  const items = [...facets.types, ...selection.types.filter(t => !facets.types.some(f => sameType(f, t))).map(t => ({ ...t, count: 0 }))];
  const { open, setOpen, visible, more } = useTop(items, chosen);
  if (!items.length) return null;
  const render = (list: typeof items) => <ul className="space-y-1">{list.map(t => <li key={`${t.department}>${t.type}`}><Check checked={chosen(t)} label={t.type} results={t.count} onChange={() => onChange({ kind: 'type', ref: { department: t.department, type: t.type } })} /></li>)}</ul>;
  return <Section title="Categoria">
    {grouped ? <div className="space-y-3">{groupTypesByDepartment(visible).map(group => <div key={group.department}><p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">{departmentLabel(group.department)}</p>{render(group.types)}</div>)}</div> : render(visible)}
    {more && <MoreButton open={open} total={items.length} onClick={() => setOpen(!open)} />}
  </Section>;
}

function ValueFilter({ title, values, chosen, onChange }: { title: string; values: FacetCount[]; chosen: string | undefined; onChange: (value: string | undefined) => void }) {
  const items = chosen && !values.some(v => v.value === chosen) ? [{ value: chosen, count: 0 }, ...values] : values;
  const { open, setOpen, visible, more } = useTop(items, item => item.value === chosen);
  if (!items.length) return null;
  return <Section title={title}>
    <ul className="space-y-1">{visible.map(v => <li key={v.value}><Check checked={v.value === chosen} label={v.value} results={v.count} onChange={() => onChange(v.value === chosen ? undefined : v.value)} /></li>)}</ul>
    {more && <MoreButton open={open} total={items.length} onClick={() => setOpen(!open)} />}
  </Section>;
}

/** Multiple choice: each ticked value adds to the others of the same attribute. */
/** One "Somente …" checkbox: products where the value is written; the rest are not claimed to lack it. */
function OnlyFilter({ title, label, values, chosen, onToggle }: { title: string; label: string; values: FacetCount[]; chosen: string[]; onToggle: (value: string) => void }) {
  return <Section title={title}><Check checked={chosen.includes('Sim')} label={label} results={values.find(v => v.value === 'Sim')?.count ?? 0} onChange={() => onToggle('Sim')} /></Section>;
}

function AttributeFilter({ title, values, others = [], note, chosen, onToggle }: { title: string; values: FacetCount[]; others?: FacetCount[] | undefined; note?: string | undefined; chosen: string[]; onToggle: (value: string) => void }) {
  const items = [...values, ...chosen.filter(c => !values.some(v => v.value === c) && !others.some(v => v.value === c)).map(value => ({ value, count: 0 }))];
  const { open, setOpen, visible, more } = useTop(items, item => chosen.includes(item.value));
  if (!items.length) return null;
  return <Section title={title}>
    <ul className="space-y-1">{visible.map(v => <li key={v.value}><Check checked={chosen.includes(v.value)} label={v.value} results={v.count} onChange={() => onToggle(v.value)} /></li>)}</ul>
    {more && <MoreButton open={open} total={items.length} onClick={() => setOpen(!open)} />}
    {others.length > 0 && <div className="mt-3"><p className="mb-1 text-xs font-semibold text-muted-foreground">Outros</p><ul className="space-y-1">{others.map(v => <li key={v.value}><Check checked={chosen.includes(v.value)} label={v.value} results={v.count} onChange={() => onToggle(v.value)} /></li>)}</ul></div>}
    {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
  </Section>;
}

function PriceFilter({ facets, selection, onChange }: { facets: ListingFacets; selection: ListingSelection; onChange: (change: ListingChange) => void }) {
  const [min, setMin] = useState(selection.priceMin ? String(selection.priceMin) : '');
  const [max, setMax] = useState(selection.priceMax ? String(selection.priceMax) : '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parse = (value: string) => { const n = Number(value.replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : undefined; };
    let low = parse(min), high = parse(max);
    if (low && high && low > high) [low, high] = [high, low];
    onChange({ kind: 'price', min: low, max: high });
  };
  const active = (band: { min: number | undefined; max: number | undefined }) => band.min === selection.priceMin && band.max === selection.priceMax;
  const shortcuts = facets.prices.filter(band => band.count > 0 || active(band));
  return <Section title="Faixa de preço">
    <form onSubmit={submit} className="flex items-end gap-2">
      <label className="min-w-0 flex-1 text-xs text-muted-foreground">Mínimo<Input inputMode="decimal" value={min} onChange={e => setMin(e.target.value)} placeholder="R$" className="mt-1 h-9 bg-card" aria-label="Preço mínimo" /></label>
      <label className="min-w-0 flex-1 text-xs text-muted-foreground">Máximo<Input inputMode="decimal" value={max} onChange={e => setMax(e.target.value)} placeholder="R$" className="mt-1 h-9 bg-card" aria-label="Preço máximo" /></label>
      <Button type="submit" size="sm" variant="outline" className="h-9">Ok</Button>
    </form>
    {shortcuts.length > 0 && <ul className="mt-3 space-y-1">{shortcuts.map(band => <li key={band.label}><Check checked={active(band)} label={band.label} results={band.count} onChange={() => onChange(active(band) ? { kind: 'price', min: undefined, max: undefined } : { kind: 'price', min: band.min, max: band.max })} /></li>)}</ul>}
    {(selection.priceMin || selection.priceMax) && !facets.prices.some(active) ? <button type="button" className="mt-2 min-h-8 text-sm font-semibold text-primary" onClick={() => { setMin(''); setMax(''); onChange({ kind: 'price', min: undefined, max: undefined }); }}>Limpar preço</button> : null}
  </Section>;
}

/** Categoria (types), Marca, Loja, Faixa de preço, Desconto informado pela loja, the type's attributes and Frete grátis, with live counts. */
export function ListingFilters({ facets, selection, groupByDepartment = false, onChange }: { facets: ListingFacets; selection: ListingSelection; groupByDepartment?: boolean; onChange: (change: ListingChange) => void }) {
  const discounts = facets.discounts.filter(d => d.count > 0 || d.value === selection.discount);
  return <div className="space-y-5">
    <TypeFilter facets={facets} selection={selection} grouped={groupByDepartment} onChange={onChange} />
    <ValueFilter title="Marca" values={facets.brands} chosen={selection.brand} onChange={value => onChange({ kind: 'brand', value })} />
    <ValueFilter title="Loja" values={facets.stores} chosen={selection.store} onChange={value => onChange({ kind: 'store', value })} />
    <PriceFilter key={`${selection.priceMin ?? ''}-${selection.priceMax ?? ''}`} facets={facets} selection={selection} onChange={onChange} />
    {discounts.length > 0 && <Section title="Desconto informado pela loja"><ul className="space-y-1">{discounts.map(d => <li key={d.value}><Check checked={selection.discount === d.value} label={`${d.value}% ou mais`} results={d.count} onChange={() => onChange({ kind: 'discount', value: selection.discount === d.value ? undefined : d.value })} /></li>)}</ul></Section>}
    {facets.attributes.map(attribute => attribute.only ? <OnlyFilter key={attribute.key} title={attribute.label} label={attribute.only} values={attribute.values} chosen={selection.attributes[attribute.key] ?? []} onToggle={value => onChange({ kind: 'attribute', key: attribute.key, value })} /> : <AttributeFilter key={attribute.key} title={attribute.label} values={attribute.values} others={attribute.others} note={attribute.note} chosen={selection.attributes[attribute.key] ?? []} onToggle={value => onChange({ kind: 'attribute', key: attribute.key, value })} />)}
    {(facets.freeShipping > 0 || selection.freeShipping) && <Section title="Frete grátis"><Check checked={Boolean(selection.freeShipping)} label="Somente com frete grátis" results={facets.freeShipping} onChange={() => onChange({ kind: 'freeShipping', value: !selection.freeShipping })} /></Section>}
  </div>;
}

type PanelData = { total: number; facets: ListingFacets; selection: ListingSelection };

/**
 * Mobile filter panel: every tick only changes a draft (counts refresh for that draft); nothing
 * navigates until "Ver X produtos", which applies all the choices at once.
 */
export function StagedListingPanel<S extends CategorySearch, D extends PanelData>({ search, initial, appliedCount, department, groupByDepartment = false, queryFor, clear, onApply }: {
  search: S; initial: PanelData; appliedCount?: number; department: string | null; groupByDepartment?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  queryFor: (draft: S) => UseQueryOptions<D, Error, D, any>; clear: (draft: S) => S; onApply: (next: S) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<S>(search);
  // Navigating while the panel is still mounted breaks the page swap, so apply after it has closed.
  const pending = useRef<S | null>(null);
  const changed = !sameListingSearch(draft, search);
  const query = useQuery({ ...queryFor(draft), enabled: open && changed, placeholderData: keepPreviousData });
  const data: PanelData = changed ? query.data ?? initial : initial;
  const counting = changed && (query.isFetching || !query.data);
  const cleared = clear(draft);
  const total = data.total;
  return <Sheet open={open} onOpenChange={next => { if (next) setDraft(search); setOpen(next); }}>
    <SheetTrigger asChild>
      <Button variant="outline" className="w-full justify-center gap-2"><SlidersHorizontal className="size-4" /><span>Filtrar ({appliedCount ?? activeFilterCount(search)})</span></Button>
    </SheetTrigger>
    <SheetContent side="left" className="flex w-[88%] max-w-sm flex-col gap-0 p-0 sm:max-w-sm" onCloseAutoFocus={event => { const next = pending.current; if (!next) return; pending.current = null; event.preventDefault(); onApply(next); }}>
      <SheetTitle className="border-b border-border px-5 py-4 font-display text-base font-bold">Filtrar</SheetTitle>
      <SheetDescription className="sr-only">Marque os filtros e toque em Ver produtos para aplicar.</SheetDescription>
      <div className="min-h-0 flex-1 overflow-y-auto p-5" aria-busy={counting}>
        <ListingFilters facets={data.facets} selection={data.selection} groupByDepartment={groupByDepartment} onChange={change => setDraft(current => applyListingChange(current, change, department))} />
      </div>
      <div className="grid grid-cols-[auto_1fr] gap-2 border-t border-border p-4">
        <Button variant="outline" onClick={() => setDraft(cleared)} disabled={sameListingSearch(cleared, draft)}>Limpar</Button>
        <Button disabled={counting} onClick={() => { if (changed) pending.current = { ...draft, pagina: 1 }; setOpen(false); }}>
          {counting ? 'Contando produtos…' : `Ver ${total.toLocaleString('pt-BR')} ${total === 1 ? 'produto' : 'produtos'}`}
        </Button>
      </div>
    </SheetContent>
  </Sheet>;
}
