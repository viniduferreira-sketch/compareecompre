import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { parseListingPrice } from '@/lib/listing-price-range';

export function PriceRangeFields({ min, max, onChange }: {
  min?: number | undefined; max?: number | undefined;
  onChange: (min: number | undefined, max: number | undefined) => void;
}) {
  const format = (value: number | undefined) => value === undefined ? '' : value.toLocaleString('pt-BR', { useGrouping: false });
  const [low, setLow] = useState(format(min));
  const [high, setHigh] = useState(format(max));
  const callback = useRef(onChange);
  useEffect(() => { callback.current = onChange; }, [onChange]);
  const lower = parseListingPrice(low), upper = parseListingPrice(high);
  const invalid = (low.trim() !== '' && lower === undefined) || (high.trim() !== '' && upper === undefined);
  const reversed = lower !== undefined && upper !== undefined && lower > upper;
  useEffect(() => {
    if (invalid || reversed || (lower === min && upper === max)) return;
    const timer = window.setTimeout(() => callback.current(lower, upper), 650);
    return () => window.clearTimeout(timer);
  }, [lower, upper, min, max, invalid, reversed]);
  return <div>
    <div className="grid grid-cols-2 gap-2">
      <label className="min-w-0 text-xs text-muted-foreground">Mínimo (R$)<Input aria-label="Preço mínimo" inputMode="decimal" value={low} onChange={e => setLow(e.target.value)} aria-invalid={invalid || reversed} className="mt-1 h-10 bg-card" placeholder="0,00" /></label>
      <label className="min-w-0 text-xs text-muted-foreground">Máximo (R$)<Input aria-label="Preço máximo" inputMode="decimal" value={high} onChange={e => setHigh(e.target.value)} aria-invalid={invalid || reversed} className="mt-1 h-10 bg-card" placeholder="Sem limite" /></label>
    </div>
    {(invalid || reversed) && <p role="alert" className="mt-2 text-xs text-destructive">{reversed ? 'O máximo deve ser maior ou igual ao mínimo.' : 'Informe um preço válido.'}</p>}
  </div>;
}