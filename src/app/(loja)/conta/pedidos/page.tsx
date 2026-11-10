import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";
import { EmptyState } from "@/components/catalog/empty-state";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { formatCents } from "@/lib/format";
import { FULFILLMENT_LABELS } from "@/lib/orders/labels";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pedidos" };

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Fortaleza" });

export default async function OrdersPage() {
  const user = await requireUser("/conta/pedidos");
  const supabase = await createClient();
  const { data: orders } = await supabase
    .from("orders")
    .select("number, status, fulfillment, total_cents, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-4">
      <h2 className="font-heading text-xl font-semibold">Pedidos</h2>
      {!orders?.length ? (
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
    </div>
  );
}
