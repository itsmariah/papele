import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Boxes, Search } from "lucide-react";
import { EmptyState } from "@/components/catalog/empty-state";
import { PaginationNav } from "@/components/pagination-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { can } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { orIlike } from "@/lib/orders/admin-filters";
import { sumActiveReservations } from "@/lib/orders/format";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { StockAdjustForm } from "./_components/stock-adjust-form";

export const metadata: Metadata = { title: "Estoque" };

const PAGE_SIZE = 30;
const VIEWS = { todos: "Todos", baixo: "Estoque baixo", esgotados: "Esgotados" } as const;
type View = keyof typeof VIEWS;
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function hrefFor(f: { view: View; q: string; page: number }) {
  const p = new URLSearchParams();
  if (f.view !== "todos") p.set("ver", f.view);
  if (f.q) p.set("busca", f.q);
  if (f.page > 1) p.set("pagina", String(f.page));
  const qs = p.toString();
  return qs ? `/admin/estoque?${qs}` : "/admin/estoque";
}

export default async function InventoryPage({ searchParams }: Props) {
  const { role } = await requirePermission("catalog.view");
  const sp = await searchParams;
  const rawView = first(sp.ver);
  const rawPage = Number.parseInt(first(sp.pagina) ?? "1", 10);
  const filters = {
    view: (rawView && rawView in VIEWS ? rawView : "todos") as View,
    q: (first(sp.busca) ?? "").trim().slice(0, 80),
    page: Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, 1000) : 1,
  };

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  let query = supabase
    .from("products")
    .select("id, name, sku, stock_quantity, low_stock_threshold, status", { count: "exact" })
    .eq("store_id", store.id)
    .neq("status", "archived");
  if (filters.view === "baixo") query = query.eq("low_stock", true);
  if (filters.view === "esgotados") query = query.eq("stock_quantity", 0);
  const search = orIlike(["name", "sku"], filters.q);
  if (search) query = query.or(search);
  const from = (filters.page - 1) * PAGE_SIZE;
  const { data, count } = await query
    .order("stock_quantity", { ascending: true })
    .order("name")
    .range(from, from + PAGE_SIZE - 1);
  const products = data ?? [];
  const pageCount = Math.ceil((count ?? 0) / PAGE_SIZE);

  // Reservas ativas dos produtos desta página (pedidos aguardando confirmação).
  const { data: reservations } = products.length
    ? await supabase
        .from("inventory_reservations")
        .select("product_id, quantity, expires_at")
        .eq("status", "active")
        .in("product_id", products.map((p) => p.id))
    : { data: [] };
  const reservedOf = (productId: string) => sumActiveReservations((reservations ?? []).filter((r) => r.product_id === productId));
  const canAdjust = can(role, "inventory.manage");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Estoque</h1>
          <p className="text-sm text-muted-foreground">
            Disponível = físico − reservado (pedidos aguardando confirmação). Toda alteração fica no histórico do produto.
          </p>
        </div>
        <Form action="/admin/estoque" className="flex w-full max-w-sm gap-2" role="search">
          {filters.view !== "todos" && <input type="hidden" name="ver" value={filters.view} />}
          <label htmlFor="busca-estoque" className="sr-only">
            Buscar produto
          </label>
          <Input id="busca-estoque" name="busca" type="search" defaultValue={filters.q} placeholder="Nome ou código" />
          <Button type="submit" variant="outline" size="icon-lg" aria-label="Buscar">
            <Search />
          </Button>
        </Form>
      </div>

      <nav aria-label="Filtrar estoque" className="flex gap-1 overflow-x-auto border-b">
        {(Object.keys(VIEWS) as View[]).map((view) => (
          <Link
            key={view}
            href={hrefFor({ view, q: filters.q, page: 1 })}
            aria-current={filters.view === view ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap",
              filters.view === view ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {VIEWS[view]}
          </Link>
        ))}
      </nav>

      {products.length === 0 ? (
        <EmptyState icon={Boxes} title={filters.view === "todos" ? "Nenhum produto encontrado" : "Nada por aqui — tudo abastecido!"} />
      ) : (
        <>
          {/* Celular: um cartão por produto. */}
          <ul className="flex flex-col gap-3 md:hidden">
            {products.map((p) => {
              const reserved = reservedOf(p.id);
              const available = Math.max(p.stock_quantity - reserved, 0);
              const low = p.stock_quantity <= p.low_stock_threshold;
              return (
                <li key={p.id} className="rounded-xl border bg-background p-4">
                  <Link href={`/admin/produtos/${p.id}`} className="font-medium hover:text-primary">
                    {p.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {p.sku ? `${p.sku} · ` : ""}aviso em {p.low_stock_threshold}
                    {p.status === "draft" && " · rascunho"}
                  </p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-muted/50 py-2">
                      <dt className="text-xs text-muted-foreground">Físico</dt>
                      <dd className={cn("font-semibold tabular-nums", low && "text-destructive")}>{p.stock_quantity}</dd>
                    </div>
                    <div className="rounded-lg bg-muted/50 py-2">
                      <dt className="text-xs text-muted-foreground">Reservado</dt>
                      <dd className="tabular-nums text-muted-foreground">{reserved}</dd>
                    </div>
                    <div className="rounded-lg bg-muted/50 py-2">
                      <dt className="text-xs text-muted-foreground">Disponível</dt>
                      <dd className="font-semibold tabular-nums">{available}</dd>
                    </div>
                  </dl>
                  {canAdjust && (
                    <div className="mt-3 border-t pt-3">
                      <StockAdjustForm productId={p.id} productName={p.name} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="hidden overflow-x-auto rounded-xl border bg-background md:block">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Produto</th>
                  <th className="px-3 py-3 text-right font-medium">Físico</th>
                  <th className="px-3 py-3 text-right font-medium">Reservado</th>
                  <th className="px-3 py-3 text-right font-medium">Disponível</th>
                  {canAdjust && <th className="px-4 py-3 font-medium">Ajustar</th>}
                </tr>
              </thead>
              <tbody className="divide-y">
                {products.map((p) => {
                  const reserved = reservedOf(p.id);
                  const available = Math.max(p.stock_quantity - reserved, 0);
                  const low = p.stock_quantity <= p.low_stock_threshold;
                  return (
                    <tr key={p.id} className="align-middle hover:bg-accent/30">
                      <td className="px-4 py-2">
                        <Link href={`/admin/produtos/${p.id}`} className="font-medium hover:text-primary">
                          {p.name}
                        </Link>
                        <span className="block text-xs text-muted-foreground">
                          {p.sku ? `${p.sku} · ` : ""}aviso em {p.low_stock_threshold}
                          {p.status === "draft" && " · rascunho"}
                        </span>
                      </td>
                      <td className={cn("px-3 py-2 text-right tabular-nums", low && "font-semibold text-destructive")}>
                        {p.stock_quantity}
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">{reserved}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{available}</td>
                      {canAdjust && (
                        <td className="px-4 py-2">
                          <StockAdjustForm productId={p.id} productName={p.name} compact />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <PaginationNav page={filters.page} pageCount={pageCount} hrefFor={(page) => hrefFor({ ...filters, page })} />
    </div>
  );
}
