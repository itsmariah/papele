"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { catalogHref, SORT_OPTIONS, type CatalogFilters, type SortKey } from "@/lib/catalog/params";

export function SortSelect({ filters }: { filters: CatalogFilters }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Ordenar por</span>
      <select
        value={filters.sort}
        disabled={pending}
        onChange={(e) => {
          const sort = e.target.value as SortKey;
          startTransition(() => router.push(catalogHref({ ...filters, sort, page: 1 })));
        }}
        className="h-9 rounded-lg border border-input bg-background px-2.5 font-medium outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
      >
        {Object.entries(SORT_OPTIONS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
