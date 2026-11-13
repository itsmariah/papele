import type { Metadata } from "next";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, Plus, Search, Tag } from "lucide-react";
import { EmptyState } from "@/components/catalog/empty-state";
import { PaginationNav } from "@/components/pagination-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { can } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { currentPrice, PRICE_COLUMNS } from "@/lib/catalog/pricing";
import { formatCents } from "@/lib/format";
import { orIlike } from "@/lib/orders/admin-filters";
import { getCurrentStore } from "@/lib/store";
import { productImageUrl } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { PRODUCT_STATUS_LABELS, PRODUCT_STATUSES } from "@/lib/validation/catalog";

export const metadata: Metadata = { title: "Produtos" };

const PAGE_SIZE = 25;
type Status = (typeof PRODUCT_STATUSES)[number];
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function hrefFor(f: { q: string; status: Status | null; categoria: string | null; page: number }) {
  const p = new URLSearchParams();
  if (f.q) p.set("busca", f.q);
  if (f.status) p.set("situacao", f.status);
  if (f.categoria) p.set("categoria", f.categoria);
  if (f.page > 1) p.set("pagina", String(f.page));
  const qs = p.toString();
  return qs ? `/admin/produtos?${qs}` : "/admin/produtos";
}

const STATUS_TONE: Record<Status, string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950 dark:text-emerald-300",
  draft: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-950 dark:text-amber-300",
  archived: "bg-muted text-muted-foreground ring-border",
};

export default async function AdminProductsPage({ searchParams }: Props) {
  const { role } = await requirePermission("catalog.view");
  const sp = await searchParams;
  const rawStatus = first(sp.situacao);
  const rawPage = Number.parseInt(first(sp.pagina) ?? "1", 10);
  const filters = {
    q: (first(sp.busca) ?? "").trim().slice(0, 80),
    status: (PRODUCT_STATUSES as readonly string[]).includes(rawStatus ?? "") ? (rawStatus as Status) : null,
    categoria: /^[0-9a-f-]{36}$/.test(first(sp.categoria) ?? "") ? first(sp.categoria)! : null,
    page: Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, 1000) : 1,
  };

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  let query = supabase
    .from("products")
    .select(
      `id, name, sku, ${PRICE_COLUMNS}, stock_quantity, low_stock_threshold, status, featured, categories(name), product_images(storage_path, position)` as const,
      { count: "exact" },
    )
    .eq("store_id", store.id)
    .order("position", { referencedTable: "product_images" })
    .limit(1, { referencedTable: "product_images" });
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.categoria) query = query.eq("category_id", filters.categoria);
  const search = orIlike(["name", "sku"], filters.q);
  if (search) query = query.or(search);

  const from = (filters.page - 1) * PAGE_SIZE;
  const [{ data, count, error }, { data: categories }] = await Promise.all([
    query.order("updated_at", { ascending: false }).range(from, from + PAGE_SIZE - 1),
    supabase.from("categories").select("id, name").eq("store_id", store.id).order("position").order("name"),
  ]);
  const products = error ? [] : data;
  const pageCount = Math.ceil((count ?? 0) / PAGE_SIZE);
  const canManage = can(role, "catalog.manage");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-semibold">Produtos</h1>
        {canManage && (
          <Button nativeButton={false} render={<Link href="/admin/produtos/novo" />}>
            <Plus /> Novo produto
          </Button>
        )}
      </div>

      <Form action="/admin/produtos" className="flex flex-wrap items-end gap-2" role="search">
        <label className="flex min-w-56 flex-1 flex-col gap-1 text-sm">
          <span className="font-medium">Buscar</span>
          <Input name="busca" type="search" defaultValue={filters.q} placeholder="Nome ou código" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Situação</span>
          <select name="situacao" defaultValue={filters.status ?? ""} className="h-8 rounded-lg border border-input bg-background px-2">
            <option value="">Todas</option>
            {PRODUCT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PRODUCT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Categoria</span>
          <select name="categoria" defaultValue={filters.categoria ?? ""} className="h-8 rounded-lg border border-input bg-background px-2">
            <option value="">Todas</option>
            {(categories ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline">
          <Search /> Filtrar
        </Button>
      </Form>

      {products.length === 0 ? (
        <EmptyState icon={Tag} title={filters.q || filters.status || filters.categoria ? "Nenhum produto encontrado" : "Nenhum produto cadastrado"}>
          {canManage && (
            <Button nativeButton={false} render={<Link href="/admin/produtos/novo" />}>
              <Plus /> Cadastrar o primeiro
            </Button>
          )}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-background">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Produto</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Categoria</th>
                <th className="px-4 py-3 text-right font-medium">Preço</th>
                <th className="px-4 py-3 text-right font-medium">Estoque</th>
                <th className="px-4 py-3 font-medium">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {products.map((p) => {
                const img = p.product_images[0];
                const low = p.stock_quantity <= p.low_stock_threshold;
                return (
                  <tr key={p.id} className="hover:bg-accent/30">
                    <td className="px-4 py-2">
                      <Link href={`/admin/produtos/${p.id}`} className="flex items-center gap-3 font-medium hover:text-primary">
                        <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                          {img ? (
                            <Image src={productImageUrl(img.storage_path)} alt="" fill sizes="40px" className="object-cover" />
                          ) : (
                            <ImageOff className="size-4 text-muted-foreground" aria-hidden />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="line-clamp-1">{p.name}</span>
                          {p.sku && <span className="block text-xs font-normal text-muted-foreground">{p.sku}</span>}
                        </span>
                      </Link>
                    </td>
                    <td className="hidden px-4 py-2 text-muted-foreground md:table-cell">{p.categories?.name ?? "—"}</td>
                    <td className="px-4 py-2 text-right">
                      <PriceCell product={p} />
                    </td>
                    <td className={cn("px-4 py-2 text-right tabular-nums", low && "font-semibold text-destructive")}>
                      {p.stock_quantity}
                      {low && <span className="sr-only"> (estoque baixo)</span>}
                    </td>
                    <td className="px-4 py-2">
                      <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", STATUS_TONE[p.status])}>
                        {PRODUCT_STATUS_LABELS[p.status]}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <PaginationNav page={filters.page} pageCount={pageCount} hrefFor={(page) => hrefFor({ ...filters, page })} />
    </div>
  );
}

/** Preço vigente; em promoção, mostra o normal riscado e um selo. */
function PriceCell({ product }: { product: Parameters<typeof currentPrice>[0] }) {
  const { priceCents, regularPriceCents } = currentPrice(product);
  if (regularPriceCents === null) return formatCents(priceCents);
  return (
    <span className="inline-flex flex-col items-end">
      <s className="text-xs text-muted-foreground">
        <span className="sr-only">Preço normal: </span>
        {formatCents(regularPriceCents)}
      </s>
      <span className="font-medium text-primary">
        <span className="sr-only">Em promoção: </span>
        {formatCents(priceCents)}
      </span>
    </span>
  );
}
