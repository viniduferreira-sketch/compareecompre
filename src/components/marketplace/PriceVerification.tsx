import { Clock3 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { verificationAge, verificationLabel } from '@/lib/price-verification';
import { cn } from '@/lib/utils';

export function PriceVerification({ verifiedAt, className }: { verifiedAt?: string | null | undefined; className?: string }) {
  // Identical server/first-client output; relative time starts after hydration.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const timestamp = verifiedAt ? Date.parse(verifiedAt) : NaN;
  const valid = Number.isFinite(timestamp);
  const absolute = valid ? new Date(timestamp).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo',
  }) : null;
  const age = now === null ? null : verificationAge(verifiedAt, now);
  const label = now === null && absolute ? `Verificado em ${absolute.split(',')[0]}`
    : age ? verificationLabel(age) : 'Verificação não informada';
  return (
    <span className={cn('inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-muted/50 px-1.5 py-1 text-[11px] font-medium leading-4 text-foreground', className)}
      title={absolute ? `Última verificação do preço: ${absolute} (Brasília)` : 'Sem data válida de verificação do preço'}>
      <Clock3 className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span>{valid && (now === null || age) ? <time dateTime={verifiedAt ?? undefined}>{label}</time> : label}</span>
    </span>
  );
}