import { Button } from "@/components/ui/button";
import { CATEGORY_ITEMS } from "@/components/category-icons/categories";
import { CategoryBlob } from "@/components/category-icons/CategoryBlob";
import { Component, Suspense, useEffect, useState, type ReactNode } from "react";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel";
import { useSuspenseQuery } from "@tanstack/react-query";
import { departmentTaxonomyQuery } from "@/lib/listing-search.queries";
import { typeLinkHref, type DepartmentTaxonomy } from "@/lib/listing-search";
import { departmentLabel } from "@/lib/departments";
import type { CategoryCover } from "@/lib/search-offers.functions";

export function PopularCategories({
  onSearch: _onSearch,
  covers: _covers,
  isLoading: _isLoading,
}: {
  onSearch: (term: string) => void;
  covers: Record<string, CategoryCover>;
  isLoading: boolean;
}) {
  // Main types under each card lead straight to the type pages (counts follow the listings). The
  // server renders them from the loader's data; the browser keeps that HTML until its own copy arrives
  // (Suspense), so both match, and a failed count request only hides the type links.
  return (
    <section className="mt-4 bg-cream py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <p className="text-xs font-bold uppercase text-primary">Atalhos para economizar</p>
      <h2 className="mb-5 mt-1 font-display text-2xl font-extrabold">O que você está procurando?</h2>
      <TaxonomyBoundary fallback={<CategoryCards taxonomy={undefined} />}>
        <Suspense fallback={<CategoryCards taxonomy={undefined} />}><CategoryCardsWithTypes /></Suspense>
      </TaxonomyBoundary>
      </div>
    </section>
  );
}

class TaxonomyBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function CategoryCardsWithTypes() {
  const { data } = useSuspenseQuery(departmentTaxonomyQuery());
  return <CategoryCards taxonomy={data} />;
}

function CategoryCards({ taxonomy }: { taxonomy: DepartmentTaxonomy | undefined }) {
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());
  const [api, setApi] = useState<CarouselApi>();
  const [snaps, setSnaps] = useState<number[]>([]);
  const [selected, setSelected] = useState(0);
  useEffect(() => {
    if (!api) return;
    const update = () => { setSnaps(api.scrollSnapList()); setSelected(api.selectedScrollSnap()); };
    update();
    api.on("select", update).on("reInit", update);
    return () => { api.off("select", update).off("reInit", update); };
  }, [api]);
  const items = CATEGORY_ITEMS.filter(({ slug }) => {
    const department = taxonomy?.find((d) => d.slug === slug);
    return !(taxonomy && department && department.total === 0);
  });
  // One row with the same behaviour as "Lojas monitoradas": side arrows, dots and swipe; ~7 cards on
  // desktop, ~2 plus a partial one on phones.
  return (
    <Carousel setApi={setApi} opts={{ align: "start", dragFree: true, containScroll: "trimSnaps" }} aria-label="Departamentos" className="category-shortcuts px-9">
      <CarouselContent className="-ml-3 cursor-grab touch-pan-y pb-3 pt-2 active:cursor-grabbing lg:-ml-4">
        {items.map(({ name: department_name, slug, imageSrc, imageAlt, blobColor, blobVariant }, index) => {
          const department = taxonomy?.find((d) => d.slug === slug);
          const name = departmentLabel(department_name);
          return (
          <CarouselItem key={slug} aria-label={`${index + 1} de ${items.length}: ${name}`} className="basis-[42%] pl-3 sm:basis-[30%] md:basis-1/4 lg:basis-1/6 lg:pl-4 xl:basis-[calc(100%/7)]">
            <Button
              asChild
              variant="ghost"
              className="category-card h-auto w-full flex-col gap-0 p-0 text-center text-foreground [&_svg]:size-auto"
            >
              <a href={`/categoria/${slug}`} aria-label={`Ver ofertas de ${name}`} draggable={false}>
                <span className="category-icon-stage">
                  <CategoryBlob color={blobColor} variant={blobVariant} />
                  {imageSrc && !failedImages.has(imageSrc) ? (
                    <img src={imageSrc} alt={imageAlt} loading="lazy" decoding="async" draggable={false} width={320} height={256} className="category-icon-art" onError={() => setFailedImages((previous) => new Set([...previous, imageSrc]))} />
                  ) : (
                    <span className="category-icon-placeholder" aria-hidden="true" />
                  )}
                </span>
                <span className="flex min-h-11 w-full items-center justify-center px-1 py-2 text-sm font-semibold leading-tight">
                  {name}
                </span>
              </a>
            </Button>
            {department && department.types.length > 0 && (
              <ul aria-label={`Tipos em ${name}`} className="-mt-1 flex flex-col items-center text-center text-xs">
                {department.types.slice(0, 3).map((type) => (
                  <li key={type.type}><a href={typeLinkHref(slug, department.department, type)} draggable={false} className="inline-flex min-h-7 items-center text-muted-foreground hover:text-primary">{type.type}</a></li>
                ))}
              </ul>
            )}
          </CarouselItem>
          );
        })}
      </CarouselContent>
      <CarouselPrevious aria-label="Departamentos anteriores" title="Departamentos anteriores" className="left-0 top-[32%] size-8 bg-card shadow-sm" />
      <CarouselNext aria-label="Próximos departamentos" title="Próximos departamentos" className="right-0 top-[32%] size-8 bg-card shadow-sm" />
      {snaps.length > 1 && (
        <div className="mt-1 flex justify-center">
          {snaps.map((_, i) => (
            <button key={i} type="button" onClick={() => api?.scrollTo(i)} aria-label={`Ir para a posição ${i + 1} de ${snaps.length}`} aria-current={i === selected ? "true" : undefined} className="group flex size-6 items-center justify-center">
              <span className={`block size-2 rounded-full transition-colors ${i === selected ? "bg-primary" : "bg-border group-hover:bg-muted-foreground"}`} />
            </button>
          ))}
        </div>
      )}
    </Carousel>
  );
}
