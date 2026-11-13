import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PackageOpen, SearchX } from "lucide-react";
import { CategoryNav, Pagination, SearchForm, SubcategoryNav } from "@/components/catalog/catalog-controls";
import { EmptyState } from "@/components/catalog/empty-state";
import { DoodleHeart, Sparkle, Squiggle } from "@/components/decor/doodles";
import { ProductGrid, ProductGridSkeleton } from "@/components/catalog/product-card";
import { SortSelect } from "@/components/catalog/sort-select";
import { Button } from "@/components/ui/button";
import { catalogHref, parseCatalogParams, type CatalogFilters } from "@/lib/catalog/params";
import { getCategories, listProducts } from "@/lib/catalog/queries";

export const metadata: Metadata = { title: "Produtos" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10">
      <header className="relative">
        <p className="mb-1 inline-flex items-center gap-1.5 font-heading text-sm font-medium text-primary">
          <Sparkle className="size-3.5" /> Catálogo
        </p>
        <h1 className="font-heading text-3xl font-semibold sm:text-4xl">
          <span className="relative inline-block">
            Produtos
            <Squiggle className="absolute -bottom-2 left-0 h-2.5 w-full text-primary/70" />
          </span>
        </h1>
        <p className="mt-4 text-muted-foreground">Cadernos, canetas, material escolar e mimos de papelaria.</p>
        <DoodleHeart className="absolute top-2 right-2 hidden size-8 rotate-12 text-tape-pink sm:block" />
      </header>
      {/* searchParams só existe na requisição: o resto da página entra no shell estático. */}
      <Suspense fallback={<CatalogSkeleton />}>
        <Catalog searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Catalog({ searchParams }: { searchParams: SearchParams }) {
  const filters = parseCatalogParams(await searchParams);
  const [categories, result] = await Promise.all([getCategories(), listProducts(filters)]);

  return (
    <div className="mt-6 flex flex-col gap-6">
      <SearchForm filters={filters} className="max-w-xl" />
      {categories.length > 0 && <CategoryNav categories={categories} filters={filters} />}
      {result.category && (
        <SubcategoryNav subcategories={result.subcategories} filters={filters} categoryName={result.category.name} />
      )}

      {result.items.length > 0 ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {summary(
                result.total,
                filters,
                result.category?.name,
                result.subcategories.filter((s) => result.activeSubs.includes(s.slug)).map((s) => s.name),
              )}
            </p>
            <SortSelect filters={filters} />
          </div>
          <ProductGrid products={result.items} priorityCount={4} />
          <Pagination filters={filters} pageCount={result.pageCount} />
        </>
      ) : (
        <NoResults filters={filters} unknownCategory={result.unknownCategory} />
      )}
    </div>
  );
}

function summary(total: number, filters: CatalogFilters, categoryName?: string, subNames: string[] = []) {
  const count = total === 1 ? "1 produto" : `${total} produtos`;
  const where = categoryName ? ` em ${categoryName}${subNames.length ? ` · ${subNames.join(" + ")}` : ""}` : "";
  return filters.q ? `${count} para “${filters.q}”${where}` : `${count}${where}`;
}

function NoResults({ filters, unknownCategory }: { filters: CatalogFilters; unknownCategory: boolean }) {
  const viewAll = (
    <Button variant="outline" nativeButton={false} render={<Link href="/produtos" />}>
      Ver todos os produtos
    </Button>
  );

  if (unknownCategory) {
    return <EmptyState icon={SearchX} title="Categoria não encontrada" description="Ela pode ter sido removida.">{viewAll}</EmptyState>;
  }
  if (filters.page > 1) {
    return (
      <EmptyState icon={SearchX} title="Esta página não existe">
        <Button variant="outline" nativeButton={false} render={<Link href={catalogHref({ ...filters, page: 1 })} />}>
          Voltar para a primeira página
        </Button>
      </EmptyState>
    );
  }
  if (filters.q) {
    return (
      <EmptyState
        icon={SearchX}
        title={`Nada encontrado para “${filters.q}”`}
        description="Confira a ortografia ou tente um termo mais geral, como “caderno” ou “caneta”."
      >
        {filters.category && (
          <Button variant="outline" nativeButton={false} render={<Link href={catalogHref({ ...filters, category: null })} />}>
            Buscar em todas as categorias
          </Button>
        )}
        {viewAll}
      </EmptyState>
    );
  }
  return (
    <EmptyState
      icon={PackageOpen}
      title={filters.category ? "Ainda não há produtos nesta categoria" : "Ainda não há produtos à venda"}
      description="Volte em breve: estamos preparando a vitrine."
    >
      {filters.category && viewAll}
    </EmptyState>
  );
}

function CatalogSkeleton() {
  return (
    <div className="mt-6 flex flex-col gap-6">
      <div className="h-10 max-w-xl animate-pulse rounded-lg bg-muted" />
      <div className="flex gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-8 w-24 animate-pulse rounded-full bg-muted" />
        ))}
      </div>
      <ProductGridSkeleton />
    </div>
  );
}
