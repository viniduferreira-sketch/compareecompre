import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, LayoutGrid, Store } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel";
import { StoreLogo } from "@/components/marketplace/StoreLogo";
import { HOME_BANNERS } from "@/components/marketplace/HeroCarousel";
import { DEPARTMENT_ICONS, TypeIcon } from "@/components/marketplace/CategoryMegaMenu";
import { categoryStoreBannersQuery } from "@/lib/listing-search.queries";
import { genericBannerCopy, storeBannerCopy, storeDisplayName, storeInitials, SUBCATEGORY_ROW_LIMIT, type BannerPhoto } from "@/lib/category-banners";
import { verificationAge, verificationLabel } from "@/lib/price-verification";
import { formatTypeParam } from "@/lib/listing-search";
import { cn } from "@/lib/utils";

type StoreSlide = { kind: "store"; id: string; store: string; count: number; photos: BannerPhoto[]; latestSync: string | null; copy: { eyebrow: string; title: string; description: string; buttonLabel: string; href: string } };
type Slide = StoreSlide | { kind: "generic"; id: string; copy: ReturnType<typeof genericBannerCopy> };

const PHOTO_TILT = ["-rotate-6 -translate-x-16 translate-y-3", "rotate-3 z-10", "rotate-[8deg] translate-x-16 -translate-y-2"];

function PhotoStack({ photos }: { photos: BannerPhoto[] }) {
  const [broken, setBroken] = useState<string[]>([]);
  const shown = photos.filter(p => !broken.includes(p.url));
  if (!shown.length) return null;
  return <div className="relative hidden h-56 w-72 items-center justify-center md:flex" aria-hidden="true">
    {shown.map((photo, i) => <div key={photo.url} className={cn("absolute flex size-40 items-center justify-center rounded-2xl bg-card p-3 shadow-lift ring-1 ring-border/40", shown.length === 1 ? "rotate-2" : PHOTO_TILT[shown.length === 2 ? i * 2 : i])}>
      <img src={photo.url} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" onError={() => setBroken(b => [...b, photo.url])} />
    </div>)}
  </div>;
}

function verifiedAgo(value: string | null): string | null {
  const age = verificationAge(value, Date.now());
  return age ? verificationLabel(age).replace(/^Verificado/, "atualizado") : null;
}

function SlideBox({ slide, slug }: { slide: Slide; slug: string }) {
  const [ago, setAgo] = useState<string | null>(null);
  const latest = slide.kind === "store" ? slide.latestSync : null;
  useEffect(() => { setAgo(verifiedAgo(latest)); }, [latest]);
  if (slide.kind === "generic") {
    const copy = slide.copy; const DeptIcon = DEPARTMENT_ICONS[slug] ?? LayoutGrid;
    return <div className="relative grid h-full items-center gap-6 overflow-hidden rounded-xl bg-electronics-gradient px-6 py-8 md:grid-cols-[minmax(0,1fr)_16rem] md:px-14 md:py-10">
      <div className="relative z-10">
        <span className="inline-flex items-center gap-2 rounded-full bg-card/80 px-3 py-1.5 text-xs font-semibold uppercase text-ink shadow-card"><Store className="size-3.5 text-primary" /> {copy.eyebrow}</span>
        <h2 className="mt-4 font-display text-2xl font-extrabold leading-tight text-ink md:text-4xl">{copy.title}</h2>
        <p className="mt-3 text-sm font-medium leading-6 text-ink/75 md:text-base">{copy.description}</p>
        <Button variant="hero" className="mt-6 rounded-full px-6" asChild><a href="#lista-produtos" onClick={e => { e.preventDefault(); document.getElementById("lista-produtos")?.scrollIntoView({ behavior: "smooth" }); }}>{copy.buttonLabel} <ArrowRight className="size-4" /></a></Button>
      </div>
      <div className="hidden justify-center md:flex"><div className="flex size-56 items-center justify-center rounded-full bg-icon-orb text-primary shadow-lift ring-8 ring-card/50"><DeptIcon className="size-24" strokeWidth={1.5} aria-hidden="true" /></div></div>
    </div>;
  }
  const { copy } = slide; const name = storeDisplayName(slide.store);
  return <div className="relative grid h-full items-center gap-6 overflow-hidden rounded-xl bg-partner-gradient px-6 py-8 text-ink-foreground shadow-card md:grid-cols-[minmax(0,1fr)_18rem] md:px-14 md:py-10">
    <div className="relative z-10 min-w-0">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StoreLogo store={slide.store} className="h-11 w-28 rounded-xl bg-card px-2 py-1 shadow-card" fallback={<span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card text-xs font-bold text-ink" aria-hidden="true">{storeInitials(name)}</span>} />
        <span className="font-semibold">{name}</span>
        <span className="flex size-4 items-center justify-center rounded-full bg-verified text-verified-foreground" aria-label="verificado"><Check className="size-3" strokeWidth={3} /></span>
        <span className="text-ink-foreground/75">loja parceira oficial</span>
      </div>
      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-ink-foreground/80">{copy.eyebrow}</p>
      <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight md:text-4xl">{copy.title}</h2>
      <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-ink-foreground/85 md:text-base">{copy.description}</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button className="rounded-full bg-card px-6 font-semibold text-ink shadow-lift hover:bg-card/90" asChild><a href={copy.href}>{copy.buttonLabel} <ArrowRight className="size-4" /></a></Button>
        <span className="text-xs text-ink-foreground/75">{slide.count}+ produtos{ago ? ` · ${ago}` : ""}</span>
      </div>
    </div>
    <div className="flex justify-center"><PhotoStack photos={slide.photos} /></div>
  </div>;
}

/** Category top banner: up to three stores with most products here (same store facet as the Loja filter), else a generic banner. */
export function CategoryBanners({ department, label, slug, introduction }: { department: string; label: string; slug: string; introduction: string }) {
  const { data, isPending } = useQuery(categoryStoreBannersQuery(department));
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const slides: Slide[] = (data ?? []).map(candidate => {
    const generated = storeBannerCopy(candidate, label);
    // Stores with a ready home banner keep their own text, inside the same partner layout.
    const home = HOME_BANNERS.find(b => b.partner && b.action.type === "store" && b.action.value === candidate.store);
    const copy = home ? { ...generated, title: home.title, description: home.description, buttonLabel: home.buttonLabel } : generated;
    return { kind: "store" as const, id: candidate.store, store: candidate.store, count: candidate.count, photos: candidate.photos, latestSync: candidate.latestSync, copy };
  });
  if (!isPending && !slides.length) slides.push({ kind: "generic", id: "generic", copy: genericBannerCopy(label, introduction) });
  const multiple = slides.length > 1;
  useEffect(() => {
    if (!api || !multiple) return;
    setCurrent(api.selectedScrollSnap());
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    api.on("select", onSelect);
    const timer = setInterval(() => api.scrollNext(), 6000);
    return () => { clearInterval(timer); api.off("select", onSelect); };
  }, [api, multiple]);
  if (isPending) return <div className="h-64 animate-pulse rounded-xl bg-muted" aria-hidden="true" />;
  if (!multiple) return <section aria-label="Destaque da categoria"><SlideBox slide={slides[0]!} slug={slug} /></section>;
  const arrow = "hidden size-10 border-ink-foreground/30 bg-ink/40 text-ink-foreground backdrop-blur hover:bg-ink/60 hover:text-ink-foreground md:flex";
  return <section aria-label="Destaques da categoria">
    <Carousel setApi={setApi} opts={{ loop: true }}>
      <CarouselContent>{slides.map(slide => <CarouselItem key={slide.id}><SlideBox slide={slide} slug={slug} /></CarouselItem>)}</CarouselContent>
      <CarouselPrevious className={cn("left-3", arrow)} /><CarouselNext className={cn("right-3", arrow)} />
    </Carousel>
    <div className="mt-3 flex justify-center gap-2">
      {slides.map((slide, i) => <button key={slide.id} type="button" aria-label={`Ir para o banner ${i + 1}`} aria-current={current === i ? "true" : undefined} onClick={() => api?.scrollTo(i)} className={cn("h-2 rounded-full transition-all", current === i ? "w-6 bg-primary" : "w-2 bg-border")} />)}
    </div>
  </section>;
}

/** Subcategory row: same type names (with products) as the Categoria filter, linking to the same tipo filter. */
export function SubcategoryRow({ department, slug, types }: { department: string; slug: string; types: Array<{ type: string; count: number }> }) {
  const [all, setAll] = useState(false);
  if (!types.length) return null;
  const sorted = [...types].sort((a, b) => b.count - a.count);
  const shown = all ? sorted : sorted.slice(0, SUBCATEGORY_ROW_LIMIT);
  const item = "flex w-24 shrink-0 flex-col items-center gap-2 rounded-lg p-2 text-center text-xs font-medium text-foreground transition-colors hover:bg-muted hover:text-primary focus-visible:bg-muted focus-visible:outline-none";
  return <nav aria-label="Subcategorias" className="mt-6">
    <ul className={cn("flex gap-2 pb-2", all ? "flex-wrap" : "overflow-x-auto overscroll-x-contain")}>
      {shown.map(t => <li key={t.type}><a href={`/categoria/${slug}?tipo=${formatTypeParam([{ department, type: t.type }], department)}`} className={item}>
        <span className="[&>span]:size-12 [&_svg]:size-5"><TypeIcon slug={slug} /></span><span className="line-clamp-2">{t.type}</span></a></li>)}
      {!all && sorted.length > SUBCATEGORY_ROW_LIMIT && <li><button type="button" onClick={() => setAll(true)} className={item}>
        <span className="flex size-12 items-center justify-center rounded-full border border-border bg-muted text-primary"><LayoutGrid className="size-5" aria-hidden="true" /></span><span>Ver todas ({sorted.length})</span></button></li>}
    </ul>
  </nav>;
}
