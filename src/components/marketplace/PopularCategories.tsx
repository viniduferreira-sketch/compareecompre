import { Button } from "@/components/ui/button";
import { CATEGORY_ITEMS } from "@/components/category-icons/categories";
import { CategoryBlob } from "@/components/category-icons/CategoryBlob";
import { Component, Suspense, useState, type ReactNode } from "react";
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
    <section className="mx-auto max-w-7xl px-4 pt-9 sm:px-6 lg:px-8">
      <p className="text-xs font-bold uppercase text-primary">Atalhos para economizar</p>
      <h2 className="mb-5 mt-1 font-display text-2xl font-extrabold">O que você está procurando?</h2>
      <TaxonomyBoundary fallback={<CategoryCards taxonomy={undefined} />}>
        <Suspense fallback={<CategoryCards taxonomy={undefined} />}><CategoryCardsWithTypes /></Suspense>
      </TaxonomyBoundary>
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
  return (
      <ul className="category-shortcuts -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 pt-2 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-7 lg:gap-4 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
        {CATEGORY_ITEMS.map(({ name: department_name, slug, imageSrc, imageAlt, blobColor, blobVariant }) => {
          const department = taxonomy?.find((d) => d.slug === slug);
          const name = departmentLabel(department_name);
          if (taxonomy && department && department.total === 0) return null;
          return (
          <li key={slug} className="category-shortcut-item min-w-0 shrink-0 snap-start lg:w-auto">
            <Button
              asChild
              variant="ghost"
              className="category-card h-auto w-full flex-col gap-0 p-0 text-center text-foreground [&_svg]:size-auto"
            >
              <a href={`/categoria/${slug}`} aria-label={`Ver ofertas de ${name}`}>
                <span className="category-icon-stage">
                  <CategoryBlob color={blobColor} variant={blobVariant} />
                  {imageSrc && !failedImages.has(imageSrc) ? (
                    <img src={imageSrc} alt={imageAlt} loading="lazy" decoding="async" width={320} height={256} className="category-icon-art" onError={() => setFailedImages((previous) => new Set([...previous, imageSrc]))} />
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
                  <li key={type.type}><a href={typeLinkHref(slug, department.department, type)} className="inline-flex min-h-7 items-center text-muted-foreground hover:text-primary">{type.type}</a></li>
                ))}
              </ul>
            )}
          </li>
          );
        })}
      </ul>
  );
}
