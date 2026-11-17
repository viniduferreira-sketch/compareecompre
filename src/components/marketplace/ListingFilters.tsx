import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { groupTypesByDepartment, TYPE_FILTER_VISIBLE, type FacetCount, type ListingChange, type ListingFacets, type ListingSelection, type TypeRef } from '@/lib/listing-search';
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
    {grouped ? <div className="space-y-3">{groupTypesByDepartment(visible).map(group => <div key={group.department}><p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">{group.department}</p>{render(group.types)}</div>)}</div> : render(visible)}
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

/** Categoria (types), Marca, Loja, Faixa de preço, Desconto mínimo and Frete grátis, with live counts. */
export function ListingFilters({ facets, selection, groupByDepartment = false, onChange }: { facets: ListingFacets; selection: ListingSelection; groupByDepartment?: boolean; onChange: (change: ListingChange) => void }) {
  const discounts = facets.discounts.filter(d => d.count > 0 || d.value === selection.discount);
  return <div className="space-y-5">
    <TypeFilter facets={facets} selection={selection} grouped={groupByDepartment} onChange={onChange} />
    <ValueFilter title="Marca" values={facets.brands} chosen={selection.brand} onChange={value => onChange({ kind: 'brand', value })} />
    <ValueFilter title="Loja" values={facets.stores} chosen={selection.store} onChange={value => onChange({ kind: 'store', value })} />
    <PriceFilter key={`${selection.priceMin ?? ''}-${selection.priceMax ?? ''}`} facets={facets} selection={selection} onChange={onChange} />
    {discounts.length > 0 && <Section title="Desconto mínimo"><ul className="space-y-1">{discounts.map(d => <li key={d.value}><Check checked={selection.discount === d.value} label={`${d.value}% ou mais`} results={d.count} onChange={() => onChange({ kind: 'discount', value: selection.discount === d.value ? undefined : d.value })} /></li>)}</ul></Section>}
    {(facets.freeShipping > 0 || selection.freeShipping) && <Section title="Frete grátis"><Check checked={Boolean(selection.freeShipping)} label="Somente com frete grátis" results={facets.freeShipping} onChange={() => onChange({ kind: 'freeShipping', value: !selection.freeShipping })} /></Section>}
  </div>;
}
