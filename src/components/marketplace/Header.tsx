import { BookOpen, Search, Ticket, Tags, TrendingDown } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BrandLogo } from "./BrandLogo";
import { CategoryMegaMenu } from "./CategoryMegaMenu";
import { safeAnalyticsText, trackEvent } from '@/lib/analytics';
import { couponsAvailableQuery } from '@/lib/coupons.queries';

export function Header({
  onSearch,
  initialTerm,
}: {
  onSearch: (term: string) => void;
  initialTerm: string;
}) {
  const [term, setTerm] = useState(initialTerm);
  const navigate = useNavigate();
  const { data: hasCoupons = false } = useQuery(couponsAvailableQuery);
  useEffect(()=>setTerm(initialTerm),[initialTerm]);
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchHidden, setSearchHidden] = useState(false);
  const searchHiddenRef = useRef(false);
  const headerRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Mobile only: the search row slides away while scrolling down and returns on scroll up.
  // The header keeps its layout height (it is translated, not resized) so content never jumps.
  const updateHeight = () => {
    const header = headerRef.current;
    const form = formRef.current;
    if (!header) return;
    const gap = form?.parentElement ? parseFloat(getComputedStyle(form.parentElement).rowGap) || 0 : 0;
    const collapse = form ? form.offsetHeight + gap : 0;
    header.style.setProperty("--search-collapse", `${collapse}px`);
    const visible = header.offsetHeight - (searchHiddenRef.current ? collapse : 0);
    document.documentElement.style.setProperty("--header-height", `${visible}px`);
  };

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 767.98px)");
    let lastY = window.scrollY;
    const apply = (next: boolean) => {
      if (searchHiddenRef.current === next) return;
      searchHiddenRef.current = next;
      setSearchHidden(next);
      updateHeight();
    };
    const onScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 8);
      const header = headerRef.current;
      const searchFocused = !!formRef.current?.contains(document.activeElement);
      if (!mobile.matches || !header || y <= header.offsetHeight || searchFocused) {
        lastY = y;
        apply(false);
        return;
      }
      const delta = y - lastY;
      if (Math.abs(delta) < 8) return;
      lastY = y;
      apply(delta > 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    mobile.addEventListener("change", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      mobile.removeEventListener("change", onScroll);
    };
  }, []);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(header);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--header-height");
    };
  }, []);

  return (
    <header
      ref={headerRef}
      data-scrolled={isScrolled}
      data-search-hidden={searchHidden}
      className={cn(
        "group sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md transition-shadow duration-200 max-md:transition-[box-shadow,transform] max-md:data-[search-hidden=true]:-translate-y-(--search-collapse)",
        isScrolled && "shadow-card",
      )}
    >
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 md:flex md:gap-8 lg:px-8">
        <div className="flex max-md:transition-transform max-md:duration-200 max-md:group-data-[search-hidden=true]:translate-y-(--search-collapse) md:contents">
          <BrandLogo />
        </div>

        <form
          ref={formRef}
          inert={searchHidden}
          aria-hidden={searchHidden || undefined}
          className="col-span-2 row-start-2 flex min-w-0 flex-1 items-center gap-2 rounded-xl border-2 border-transparent bg-muted p-1 pl-3.5 transition-colors focus-within:border-primary/30 focus-within:bg-card max-md:transition-[border-color,background-color,opacity] max-md:duration-200 max-md:group-data-[search-hidden=true]:pointer-events-none max-md:group-data-[search-hidden=true]:opacity-0 md:mx-auto md:max-w-2xl"
          onSubmit={(event) => {
            event.preventDefault();
            if (term.trim()) {
              const search_term = safeAnalyticsText(term);
              if (search_term) trackEvent('search', { search_term });
              void navigate({to:'/busca',search:{q:term.trim()}});
            }
          }}
        >
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Busque produtos, marcas e muito mais..."
            aria-label="Busque produtos, marcas e muito mais"
            className="h-9 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <Button type="submit" variant="hero" className="h-9 shrink-0 rounded-lg px-5 text-sm font-bold">
            Buscar
          </Button>
        </form>
        <nav aria-label="Atalhos" className="col-start-2 row-start-1 flex shrink-0 items-center max-sm:gap-0 max-md:transition-transform max-md:duration-200 max-md:group-data-[search-hidden=true]:translate-y-(--search-collapse)">
          <CategoryMegaMenu />
          <Button asChild variant="ghost" className="px-2 text-xs font-semibold max-lg:size-10 max-lg:px-0 sm:text-sm"><Link to="/ofertas" title="Ofertas"><Tags className="size-4" aria-hidden="true"/><span className="max-lg:sr-only">Ofertas</span></Link></Button>
          <Button asChild variant="ghost" className="px-2 text-xs font-semibold max-lg:size-10 max-lg:px-0 sm:text-sm"><Link to="/quedas-de-preco" title="Quedas de preço"><TrendingDown className="size-4" aria-hidden="true"/><span className="max-lg:sr-only">Quedas</span></Link></Button>
          {hasCoupons && <Button asChild variant="ghost" className="px-2 text-xs font-semibold max-lg:size-10 max-lg:px-0 sm:text-sm">
            <Link to="/cupons" title="Cupons"><Ticket className="size-4" aria-hidden="true" /><span className="max-lg:sr-only">Cupons</span></Link>
          </Button>}
          <Button asChild variant="ghost" className="px-2 text-xs font-semibold max-lg:size-10 max-lg:px-0 sm:text-sm">
            <Link to="/blog" title="Blog"><BookOpen className="size-4" aria-hidden="true" /><span className="max-lg:sr-only">Blog</span></Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
