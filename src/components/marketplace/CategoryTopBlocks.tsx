import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, LayoutGrid, Store } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel";
import { BannerPicture, HOME_BANNERS } from "@/components/marketplace/HeroCarousel";
import { DEPARTMENT_ICONS, TypeIcon } from "@/components/marketplace/CategoryMegaMenu";
import { categoryStoreBannersQuery } from "@/lib/listing-search.queries";
import { genericBannerCopy, storeBannerCopy, SUBCATEGORY_ROW_LIMIT } from "@/lib/category-banners";
import { formatTypeParam } from "@/lib/listing-search";
import { cn } from "@/lib/utils";

type Slide =
  | { kind: "home"; id: string; banner: (typeof HOME_BANNERS)[number] }
  | { kind: "store"; id: string; copy: ReturnType<typeof storeBannerCopy>; imageUrl: string | null; imageAlt: string | null }
  | { kind: "generic"; id: string; copy: ReturnType<typeof genericBannerCopy> };

const BACKGROUNDS = ["bg-electronics-gradient", "bg-sports-gradient", "bg-beauty-gradient"];

function SlideBox({ slide, index, slug }: { slide: Slide; index: number; slug: string }) {
  if (slide.kind === "home") {
    const b = slide.banner; const Icon = b.icon;
    return <div className={cn("relative h-full rounded-xl px-6 py-10 md:px-14 md:py-16", b.image ? "banner-image-box overflow-clip" : "min-h-[300px]", b.backgroundClass)}>
      {b.image ? <BannerPicture image={b.image} /> : null}
      <div className="relative z-10 max-w-2xl md:max-w-[58%]">
        <span className="inline-flex items-center gap-2 rounded-full bg-card/80 px-3 py-1.5 text-xs font-semibold uppercase text-ink shadow-card"><Icon className="size-3.5 text-primary" /> {b.eyebrow}</span>
        <h2 className="mt-4 font-display text-3xl font-extrabold leading-tight text-ink md:text-4xl">{b.title}</h2>
        <p className="mt-3 text-sm font-medium leading-6 text-ink/75 md:text-base">{b.description}</p>
        <Button variant="hero" className="mt-6 rounded-full px-6" asChild><a href={`/lojas-monitoradas?loja=${encodeURIComponent(b.action.value)}`}>{b.buttonLabel} <ArrowRight className="size-4" /></a></Button>
      </div>
    </div>;
  }
  const copy = slide.copy;
  const DeptIcon = DEPARTMENT_ICONS[slug] ?? LayoutGrid;
  return <div className={cn("relative grid h-full items-center gap-6 overflow-hidden rounded-xl px-6 py-8 md:grid-cols-[minmax(0,1fr)_16rem] md:px-14 md:py-10", BACKGROUNDS[index % BACKGROUNDS.length])}>
    <div className="relative z-10">
      <span className="inline-flex items-center gap-2 rounded-full bg-card/80 px-3 py-1.5 text-xs font-semibold uppercase text-ink shadow-card"><Store className="size-3.5 text-primary" /> {copy.eyebrow}</span>
      <h2 className="mt-4 font-display text-2xl font-extrabold leading-tight text-ink md:text-4xl">{copy.title}</h2>
      <p className="mt-3 text-sm font-medium leading-6 text-ink/75 md:text-base">{copy.description}</p>
      <Button variant="hero" className="mt-6 rounded-full px-6" asChild>
        {slide.kind === "store"
          ? <a href={slide.copy.href}>{copy.buttonLabel} <ArrowRight className="size-4" /></a>
          : <a href="#lista-produtos" onClick={e => { e.preventDefault(); document.getElementById("lista-produtos")?.scrollIntoView({ behavior: "smooth" }); }}>{copy.buttonLabel} <ArrowRight className="size-4" /></a>}
      </Button>
    </div>
    <div className="hidden justify-center md:flex">
      {slide.kind === "store" && slide.imageUrl
        ? <div className="flex size-56 items-center justify-center rounded-2xl bg-card p-4 shadow-card"><img src={slide.imageUrl} alt={slide.imageAlt ?? ""} loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" onError={e => { e.currentTarget.style.visibility = "hidden"; }} /></div>
        : <div className="flex size-48 items-center justify-center rounded-full bg-card/80 text-primary shadow-card"><DeptIcon className="size-24" strokeWidth={1.5} aria-hidden="true" /></div>}
    </div>
  </div>;
}

/** Category top banner: up to three stores with most products here (same store facet as the Loja filter), else a generic banner. */
export function CategoryBanners({ department, label, slug, introduction }: { department: string; label: string; slug: string; introduction: string }) {
  const { data, isPending } = useQuery(categoryStoreBannersQuery(department));
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const slides: Slide[] = (data ?? []).map(candidate => {
    const home = HOME_BANNERS.find(b => b.partner && b.action.type === "store" && b.action.value === candidate.store);
    return home ? { kind: "home" as const, id: candidate.store, banner: home } : { kind: "store" as const, id: candidate.store, copy: storeBannerCopy(candidate, label), imageUrl: candidate.imageUrl, imageAlt: candidate.imageAlt };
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
  if (isPending) return <div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" aria-hidden="true" />;
  if (!multiple) return <section className="mt-6" aria-label="Destaque da categoria"><SlideBox slide={slides[0]!} index={0} slug={slug} /></section>;
  return <section className="mt-6" aria-label="Destaques da categoria">
    <Carousel setApi={setApi} opts={{ loop: true }}>
      <CarouselContent>{slides.map((slide, i) => <CarouselItem key={slide.id}><SlideBox slide={slide} index={i} slug={slug} /></CarouselItem>)}</CarouselContent>
      <CarouselPrevious className="left-3 hidden md:flex" /><CarouselNext className="right-3 hidden md:flex" />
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
