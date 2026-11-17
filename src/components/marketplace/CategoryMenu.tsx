import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LayoutGrid } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { departmentTaxonomyQuery } from '@/lib/listing-search.queries';
import { typeLinkHref } from '@/lib/listing-search';
import { departmentLabel } from '@/lib/departments';

const TYPES_SHOWN = 6;

/** Departments with their main types and product counts (same numbers as the listings). */
export function CategoryMenu() {
  const [open, setOpen] = useState(false);
  const { data, isPending, isError } = useQuery({ ...departmentTaxonomyQuery(), enabled: open });
  return <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger asChild>
      <Button variant="ghost" title="Categorias" className="px-2 text-xs font-semibold max-sm:size-10 max-sm:px-0 sm:text-sm"><LayoutGrid className="size-4" aria-hidden="true" /><span className="max-sm:sr-only">Categorias</span></Button>
    </SheetTrigger>
    <SheetContent side="left" className="flex w-[88%] max-w-md flex-col gap-0 p-0 sm:max-w-md">
      <SheetTitle className="border-b border-border px-5 py-4 font-display text-base font-bold">Categorias</SheetTitle>
      <SheetDescription className="sr-only">Departamentos e principais tipos de produto.</SheetDescription>
      <nav aria-label="Departamentos" className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {isPending ? <p className="text-sm text-muted-foreground">Carregando categorias…</p> : isError ? <p className="text-sm text-muted-foreground">Não foi possível carregar as categorias agora.</p> :
          <ul className="space-y-5">{data.filter(d => d.total > 0).map(department => <li key={department.slug}>
            <a href={`/categoria/${department.slug}`} className="flex min-h-9 items-baseline justify-between gap-2 font-bold text-foreground hover:text-primary">{departmentLabel(department.department)}<span className="text-xs font-normal tabular-nums text-muted-foreground">{department.total.toLocaleString('pt-BR')}</span></a>
            <ul className="mt-1 space-y-0.5 border-l border-border pl-3">{department.types.slice(0, TYPES_SHOWN).map(type => <li key={type.type}>
              <a href={typeLinkHref(department.slug, department.department, type)} className="flex min-h-8 items-center justify-between gap-2 text-sm text-muted-foreground hover:text-primary">{type.type}<span className="text-xs tabular-nums">({type.count.toLocaleString('pt-BR')})</span></a>
            </li>)}
            {department.types.length > TYPES_SHOWN && <li><a href={`/categoria/${department.slug}`} className="flex min-h-8 items-center text-sm font-semibold text-primary">Ver todos os tipos</a></li>}</ul>
          </li>)}</ul>}
      </nav>
    </SheetContent>
  </Sheet>;
}
