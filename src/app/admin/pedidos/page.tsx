import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Package, Search } from "lucide-react";
import { EmptyState } from "@/components/catalog/empty-state";
import { PaginationNav } from "@/components/pagination-nav";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { can } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { formatCents, formatDateTime } from "@/lib/format";
import {
  ADMIN_ORDERS_PAGE_SIZE,
  adminOrdersHref,
  escapeLike,
  ORDER_TABS,
  parseAdminOrderFilters,
  type AdminOrderFilters,
  type OrderTab,
} from "@/lib/orders/admin-filters";
import { FULFILLMENT_LABELS } from "@/lib/orders/labels";
import { customerWhatsAppHref } from "@/lib/orders/whatsapp";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { OrderQuickActions, WaitingSince } from "./order-row";

export const metadata: Metadata = { title: "Pedidos" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminOrdersPage({ searchParams }: Props) {
  const { role } = await requirePermission("orders.view");
  const canUpdate = can(role, "orders.update_status");
  const filters = parseAdminOrderFilters(await searchParams);
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);

  let query = supabase
    .from("orders")
    .select("id, number, status, fulfillment, customer_name, customer_phone, total_cents, created_at, reserved_until", {
      count: "exact",
    })
    .eq("store_id", store.id);

  const statuses = ORDER_TABS[filters.tab].statuses;
  if (statuses) query = query.in("status", statuses);
  if (/^\d{1,12}$/.test(filters.q)) query = query.eq("number", Number(filters.q));
  else if (filters.q) query = query.ilike("customer_name", `%${escapeLike(filters.q)}%`);

  const from = (filters.page - 1) * ADMIN_ORDERS_PAGE_SIZE;
  // Em aberto: os mais antigos primeiro (fila de atendimento). Demais abas: mais recentes primeiro.
  const { data, count, error } = await query
    .order("created_at", { ascending: filters.tab === "abertos" || filters.tab === "aguardando" })
    .range(from, from + ADMIN_ORDERS_PAGE_SIZE - 1);
  const orders = error ? [] : data;
  const pageCount = Math.ceil((count ?? 0) / ADMIN_ORDERS_PAGE_SIZE);
  // O detalhe volta para esta mesma aba/busca/página.
  const listHref = adminOrdersHref(filters);
  const detailHref = (number: number) =>
    listHref === "/admin/pedidos" ? `/admin/pedidos/${number}` : `/admin/pedidos/${number}?de=${encodeURIComponent(listHref)}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold">Pedidos</h1>
        <Form action="/admin/pedidos" className="flex w-full max-w-sm gap-2" role="search">
          {filters.tab !== "abertos" && <input type="hidden" name="status" value={filters.tab} />}
          <label htmlFor="busca-pedido" className="sr-only">
            Buscar por número ou nome do cliente
          </label>
          <Input id="busca-pedido" name="busca" type="search" defaultValue={filters.q} placeholder="Nº do pedido ou cliente" />
          <Button type="submit" variant="outline" size="icon-lg" aria-label="Buscar">
            <Search />
          </Button>
        </Form>
      </div>

      <Tabs filters={filters} />

      {orders.length === 0 ? (
        <EmptyState icon={Package} title={filters.q ? "Nenhum pedido encontrado" : "Nenhum pedido aqui"} />
      ) : (
        <>
          {/* Celular: um cartão por pedido. */}
          <ul className="flex flex-col gap-3 md:hidden">
            {orders.map((o) => (
              <li key={o.id} className="rounded-xl border bg-background p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={detailHref(o.number)} className="text-base font-semibold text-primary hover:underline">
                      #{o.number}
                    </Link>
                    <p className="truncate font-medium">{o.customer_name}</p>
                  </div>
                  <OrderStatusBadge status={o.status} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatDateTime(o.created_at)} · {FULFILLMENT_LABELS[o.fulfillment]} ·{" "}
                  <span className="font-medium text-foreground">{formatCents(o.total_cents)}</span>
                </p>
                {o.status === "awaiting_confirmation" && <WaitingSince createdAt={o.created_at} reservedUntil={o.reserved_until} />}
                <div className="mt-3 border-t pt-3">
                  <OrderQuickActions
                    orderId={o.id}
                    number={o.number}
                    status={o.status}
                    fulfillment={o.fulfillment}
                    canUpdate={canUpdate}
                    whatsAppHref={customerWhatsAppHref({
                      customerPhone: o.customer_phone,
                      customerName: o.customer_name,
                      number: o.number,
                      storeName: store.name,
                    })}
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-xl border bg-background md:block">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Pedido</th>
                  <th className="px-4 py-3 font-medium">Cliente</th>
                  <th className="hidden px-4 py-3 font-medium lg:table-cell">Recebimento</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-accent/30">
                    <td className="px-4 py-3">
                      <Link href={detailHref(o.number)} className="font-semibold text-primary hover:underline">
                        #{o.number}
                      </Link>
                      <span className="block text-xs text-muted-foreground">{formatDateTime(o.created_at)}</span>
                      {o.status === "awaiting_confirmation" && (
                        <WaitingSince createdAt={o.created_at} reservedUntil={o.reserved_until} />
                      )}
                    </td>
                    <td className="max-w-48 truncate px-4 py-3">{o.customer_name}</td>
                    <td className="hidden px-4 py-3 lg:table-cell">{FULFILLMENT_LABELS[o.fulfillment]}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatCents(o.total_cents)}</td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3">
                      <OrderQuickActions
                        orderId={o.id}
                        number={o.number}
                        status={o.status}
                        fulfillment={o.fulfillment}
                        canUpdate={canUpdate}
                        whatsAppHref={customerWhatsAppHref({
                          customerPhone: o.customer_phone,
                          customerName: o.customer_name,
                          number: o.number,
                          storeName: store.name,
                        })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <PaginationNav page={filters.page} pageCount={pageCount} hrefFor={(page) => adminOrdersHref({ ...filters, page })} />
    </div>
  );
}

function Tabs({ filters }: { filters: AdminOrderFilters }) {
  return (
    <nav aria-label="Filtrar por status" className="flex gap-1 overflow-x-auto border-b">
      {(Object.keys(ORDER_TABS) as OrderTab[]).map((tab) => {
        const active = filters.tab === tab;
        return (
          <Link
            key={tab}
            href={adminOrdersHref({ tab, q: filters.q })}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap",
              active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {ORDER_TABS[tab].label}
          </Link>
        );
      })}
    </nav>
  );
}
