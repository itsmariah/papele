import Form from "next/form";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { catalogHref, DEFAULT_SORT, type CatalogFilters } from "@/lib/catalog/params";
import type { Category } from "@/lib/catalog/queries";
import { cn } from "@/lib/utils";

/** Busca por GET: funciona sem JavaScript e mantém categoria/ordem atuais. */
export function SearchForm({ filters, className }: { filters?: CatalogFilters; className?: string }) {
  return (
    <Form action="/produtos" role="search" className={cn("flex gap-2", className)}>
      <label htmlFor="busca" className="sr-only">
        Buscar produtos
      </label>
      <Input
        id="busca"
        name="busca"
        type="search"
        defaultValue={filters?.q}
        placeholder="Buscar cadernos, canetas, mochilas…"
        maxLength={80}
        className="h-10"
      />
      {filters?.category && <input type="hidden" name="categoria" value={filters.category} />}
      {filters && filters.sort !== DEFAULT_SORT && <input type="hidden" name="ordem" value={filters.sort} />}
      <Button type="submit" size="lg" className="h-10" aria-label="Buscar">
        <Search />
        <span className="hidden sm:inline">Buscar</span>
      </Button>
    </Form>
  );
}

export function CategoryNav({ categories, filters }: { categories: Category[]; filters: CatalogFilters }) {
  const chip = (href: string, label: string, active: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary hover:text-primary",
      )}
    >
      {label}
    </Link>
  );
  // Trocar de categoria mantém a busca e a ordem, mas volta para a 1ª página.
  return (
    <nav aria-label="Categorias" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {chip(catalogHref({ ...filters, category: null, page: 1 }), "Todos", !filters.category)}
      {categories.map((c) =>
        chip(catalogHref({ ...filters, category: c.slug, page: 1 }), c.name, filters.category === c.slug),
      )}
    </nav>
  );
}

export function Pagination({ filters, pageCount }: { filters: CatalogFilters; pageCount: number }) {
  if (pageCount <= 1) return null;
  const { page } = filters;
  const link = (target: number, label: React.ReactNode, aria: string) => (
    <Button
      variant="outline"
      nativeButton={false}
      aria-label={aria}
      render={<Link href={catalogHref({ ...filters, page: target })} />}
    >
      {label}
    </Button>
  );
  return (
    <nav aria-label="Paginação" className="flex items-center justify-center gap-3">
      {page > 1 ? link(page - 1, <><ChevronLeft /> Anterior</>, "Página anterior") : <span className="w-24" />}
      <span className="text-sm text-muted-foreground">
        Página {page} de {pageCount}
      </span>
      {page < pageCount ? link(page + 1, <>Próxima <ChevronRight /></>, "Próxima página") : <span className="w-24" />}
    </nav>
  );
}
