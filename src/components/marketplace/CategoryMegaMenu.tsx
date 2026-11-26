import { Car, ChevronDown, Dumbbell, Gamepad2, Hammer, Home, LayoutGrid, Monitor, Shirt, Smartphone, Sparkles, ToyBrick, BookOpen, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { CATEGORY_MENU, MENU_VISIBLE_TYPES, type MenuDepartment } from "@/lib/category-menu";
import { cn } from "@/lib/utils";
import { imageFor } from "@/components/category-icons/categories";
import { subcategoryEmojiUrl } from "@/lib/subcategory-icons";

export const DEPARTMENT_ICONS: Record<string, LucideIcon> = {
  eletronicos: Monitor, moda: Shirt, casa: Home, celulares: Smartphone, games: Gamepad2, beleza: Sparkles, esportes: Dumbbell,
  brinquedos: ToyBrick, automotivo: Car, "ferramentas-e-construcao": Hammer, "livros-e-papelaria": BookOpen, "alimentos-e-bebidas": UtensilsCrossed,
};

/** Department 3D artwork, falling back to the outline icon when no image exists. */
export function DepartmentArt({ slug, className }: { slug: string; className?: string }) {
  const src = imageFor(slug);
  const Icon = DEPARTMENT_ICONS[slug] ?? LayoutGrid;
  return src ? <img src={src} alt="" aria-hidden="true" loading="lazy" decoding="async" className={cn("object-contain", className)} /> : <Icon className={className} strokeWidth={1.75} aria-hidden="true" />;
}

/** Circular subcategory badge: Fluent 3D emoji for the type, else the department artwork. */
export function TypeIcon({ slug, type }: { slug: string; type?: string }) {
  const emoji = type ? subcategoryEmojiUrl(type) : undefined;
  return <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-muted p-1 text-primary">
    {emoji ? <img src={emoji} alt="" aria-hidden="true" loading="lazy" decoding="async" className="size-full object-contain" /> : <DepartmentArt slug={slug} className="size-full" />}
  </span>;
}

function TypeLinks({ department, onNavigate, className }: { department: MenuDepartment; onNavigate: () => void; className?: string }) {
  const shown = department.types.slice(0, MENU_VISIBLE_TYPES);
  return <ul className={cn("grid grid-cols-2 gap-1", className)}>
    {shown.map(type => <li key={type.name}><a href={type.href} onClick={onNavigate} className="flex min-h-10 items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-muted hover:text-primary focus-visible:bg-muted focus-visible:outline-none"><TypeIcon slug={department.slug} type={type.name} /><span className="min-w-0">{type.name}</span></a></li>)}
    {department.types.length > MENU_VISIBLE_TYPES && <li className="col-span-2"><a href={department.href} onClick={onNavigate} className="inline-flex min-h-10 items-center px-2 text-sm font-semibold text-primary underline-offset-2 hover:underline">Ver todas ({department.types.length})</a></li>}
  </ul>;
}

/** "Categorias" header entry: two-column hover/click panel on desktop, accordion panel on touch screens. */
export function CategoryMegaMenu() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const close = () => { setOpen(false); setActive(0); };
  const hoverOpen = () => { clearTimeout(timer.current); if (window.matchMedia("(hover: hover) and (min-width: 768px)").matches) setOpen(true); };
  const hoverClose = () => { clearTimeout(timer.current); if (window.matchMedia("(hover: hover) and (min-width: 768px)").matches) timer.current = setTimeout(close, 150); };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { close(); rootRef.current?.querySelector<HTMLButtonElement>("button")?.focus(); } };
    const onPointer = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) close(); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const current = CATEGORY_MENU[active] ?? CATEGORY_MENU[0]!;
  return <div ref={rootRef} onMouseEnter={hoverOpen} onMouseLeave={hoverClose} className="md:static">
    <button type="button" aria-expanded={open} aria-controls="category-mega-menu" title="Categorias" onClick={() => (open ? close() : setOpen(true))}
      className={cn("inline-flex h-10 items-center gap-1 rounded-md px-2 text-xs font-semibold transition-colors hover:bg-accent hover:text-accent-foreground sm:text-sm", open && "text-primary")}>
      <LayoutGrid className="size-4" aria-hidden="true" /><span className="max-lg:sr-only">Categorias</span>
      <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden="true" />
    </button>
    {open && <div id="category-mega-menu" className="absolute inset-x-0 top-full border-b border-border bg-card shadow-card">
      <nav aria-label="Categorias" className="mx-auto hidden max-w-7xl grid-cols-[16rem_minmax(0,1fr)] gap-6 px-4 py-4 md:grid lg:px-8">
        <ul className="border-r border-border pr-2">
          {CATEGORY_MENU.map((department, index) => <li key={department.slug}>
            <a href={department.href} onClick={close} onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)}
              className={cn("flex min-h-9 items-center border-l-2 border-transparent px-3 text-sm transition-colors hover:text-primary focus-visible:outline-none", index === active && "border-primary bg-primary/10 font-bold text-primary")}><DepartmentArt slug={department.slug} className="mr-2 size-6 shrink-0" />{department.label}</a>
          </li>)}
        </ul>
        <div>
          <a href={current.href} onClick={close} className="mb-2 inline-block px-2 text-base font-bold text-foreground hover:text-primary">{current.label}</a>
          <TypeLinks department={current} onNavigate={close} />
        </div>
      </nav>
      <nav aria-label="Categorias" className="max-h-[calc(100dvh-var(--header-height,4rem))] overflow-y-auto overscroll-contain px-4 py-2 md:hidden">
        <ul className="divide-y divide-border">
          {CATEGORY_MENU.map(department => <li key={department.slug}>
            <details className="group/dep">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold group-open/dep:text-primary [&::-webkit-details-marker]:hidden">
                {department.label}<ChevronDown className="size-4 transition-transform group-open/dep:rotate-180" aria-hidden="true" />
              </summary>
              <div className="pb-3">
                <a href={department.href} onClick={close} className="mb-1 inline-flex min-h-10 items-center px-2 text-sm font-semibold text-primary">Ver {department.label}</a>
                <TypeLinks department={department} onNavigate={close} className="grid-cols-1 sm:grid-cols-2" />
              </div>
            </details>
          </li>)}
        </ul>
      </nav>
    </div>}
  </div>;
}
