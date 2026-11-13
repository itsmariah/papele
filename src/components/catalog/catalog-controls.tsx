import Form from "next/form";
import Link from "next/link";
import { Check, Search } from "lucide-react";
import { PaginationNav } from "@/components/pagination-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { catalogHref, DEFAULT_SORT, toggleSubcategory, type CatalogFilters } from "@/lib/catalog/params";
import type { Category, Subcategory } from "@/lib/catalog/queries";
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
      {filters?.category && filters.subs.length > 0 && <input type="hidden" name="sub" value={filters.subs.join(",")} />}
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
        "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium shadow-xs transition",
        active
          ? "-rotate-1 border-primary bg-primary text-primary-foreground"
          : "bg-card hover:-rotate-1 hover:border-primary hover:text-primary",
      )}
    >
      {label}
    </Link>
  );
  // Trocar de categoria mantém a busca e a ordem, mas volta para a 1ª página.
  return (
    <nav aria-label="Categorias" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {chip(catalogHref({ ...filters, category: null, subs: [], page: 1 }), "Todos", !filters.category)}
      {categories.map((c) =>
        chip(catalogHref({ ...filters, category: c.slug, subs: [], page: 1 }), c.name, filters.category === c.slug),
      )}
    </nav>
  );
}

/**
 * Subcategorias da categoria atual. Seleção múltipla: o produto precisa ter todas.
 * São links (funcionam com TAB/Enter e sem JS); o estado vai no texto para leitores de tela.
 */
export function SubcategoryNav({
  subcategories,
  filters,
  categoryName,
}: {
  subcategories: Subcategory[];
  filters: CatalogFilters;
  categoryName: string;
}) {
  if (subcategories.length === 0) return null;
  const allActive = filters.subs.length === 0;
  return (
    <nav aria-label={`Filtrar ${categoryName}`} className="flex flex-col gap-2">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Filtrar {categoryName.toLowerCase()} <span className="font-normal normal-case">(pode escolher várias)</span>
      </p>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <li className="shrink-0">
          <Link
            href={catalogHref({ ...filters, subs: [], page: 1 })}
            aria-current={allActive ? "true" : undefined}
            className={subChipClass(allActive)}
          >
            Todos
          </Link>
        </li>
        {subcategories.map((s) => {
          const active = filters.subs.includes(s.slug);
          return (
            <li key={s.id} className="shrink-0">
              <Link
                href={catalogHref(toggleSubcategory(filters, s.slug))}
                aria-current={active ? "true" : undefined}
                className={subChipClass(active)}
              >
                {active && <Check className="size-3.5" aria-hidden />}
                {s.name}
                <span className="sr-only">{active ? " (selecionado, clique para remover)" : ""}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const subChipClass = (active: boolean) =>
  cn(
    "inline-flex min-h-9 items-center gap-1 rounded-lg border border-dashed px-3 text-sm transition-colors",
    active ? "border-solid border-primary bg-accent font-medium text-accent-foreground" : "hover:border-primary hover:text-primary",
  );

export function Pagination({ filters, pageCount }: { filters: CatalogFilters; pageCount: number }) {
  return (
    <PaginationNav page={filters.page} pageCount={pageCount} hrefFor={(page) => catalogHref({ ...filters, page })} />
  );
}
