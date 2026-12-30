import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Read-only stars for a note from 0 to 5 (fractions fill part of a star). */
export function ReviewStars({ value, className, size = 'size-4' }: { value: number; className?: string; size?: string }) {
  return (
    <span className={cn('inline-flex shrink-0', className)} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className={cn('relative', size)}>
            <Star className={cn('absolute inset-0 text-brand/30', size)} strokeWidth={1.75} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={cn('fill-brand text-brand', size)} strokeWidth={1.75} />
            </span>
          </span>
        );
      })}
    </span>
  );
}
