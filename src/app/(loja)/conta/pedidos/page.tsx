import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";
import { EmptyState } from "@/components/catalog/empty-state";
import { PaginationNav } from "@/components/pagination-nav";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { formatCents } from "@/lib/format";
import { FULFILLMENT_LABELS } from "@/lib/orders/labels";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pedidos" };

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Fortaleza" });

const PAGE_SIZE = 10;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function OrdersPage({ searchParams }: Props) {
  const user = await requireUser("/conta/pedidos");
  const raw = (await searchParams).pagina;
  const parsed = Number.parseInt((Array.isArray(raw) ? raw[0] : raw) ?? "1", 10);
  const page = Number.isFinite(parsed) && parsed >= 1 ? Math.min(parsed, 1000) : 1;

  const supabase = await createClient();
  const from = (page - 1) * PAGE_SIZE;
  const { data: orders, count } = await supabase
    .from("orders")
    .select("number, status, fulfillment, total_cents, created_at", { count: "exact" })
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  const pageCount = Math.ceil((count ?? 0) / PAGE_SIZE);

  return (
    <div className="space-y-4">
      <h2 className="font-heading text-xl font-semibold">Pedidos</h2>
      {!orders?.length && page > 1 ? (
        <EmptyState icon={Package} title="Esta página não existe.">
          <Button variant="outline" nativeButton={false} render={<Link href="/conta/pedidos" />}>
            Ver pedidos recentes
          </Button>
        </EmptyState>
      ) : !orders?.length ? (
        <EmptyState icon={Package} title="Você ainda não fez nenhum pedido.">
          <Button variant="outline" nativeButton={false} render={<Link href="/produtos" />}>
            Ver produtos
          </Button>
        </EmptyState>
      ) : (
        <ul className="divide-y rounded-xl border">
          {orders.map((o) => (
            <li key={o.number}>
              <Link href={`/conta/pedidos/${o.number}`} className="flex items-center gap-4 px-4 py-3 hover:bg-accent/40">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">Pedido #{o.number}</p>
                  <p className="text-sm text-muted-foreground">
                    {dateFormat.format(new Date(o.created_at))} · {FULFILLMENT_LABELS[o.fulfillment]}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <OrderStatusBadge status={o.status} />
                  <span className="text-sm font-semibold">{formatCents(o.total_cents)}</span>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <PaginationNav
        page={page}
        pageCount={pageCount}
        hrefFor={(p) => (p > 1 ? `/conta/pedidos?pagina=${p}` : "/conta/pedidos")}
      />
    </div>
  );
}
