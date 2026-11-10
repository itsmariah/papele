import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { adminOrdersHref } from "@/lib/orders/admin-filters";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Painel" };

export default async function AdminPage() {
  await requirePermission("orders.view");
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);

  const count = (statuses: ("awaiting_confirmation" | "confirmed" | "preparing" | "ready_for_pickup" | "out_for_delivery")[]) =>
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", store.id).in("status", statuses);

  const [awaiting, inProgress, handoff] = await Promise.all([
    count(["awaiting_confirmation"]),
    count(["confirmed", "preparing"]),
    count(["ready_for_pickup", "out_for_delivery"]),
  ]);

  const cards = [
    { label: "Aguardando confirmação", value: awaiting.count ?? 0, href: adminOrdersHref({ tab: "aguardando" }), highlight: true },
    { label: "Confirmados / em preparo", value: inProgress.count ?? 0, href: adminOrdersHref({ tab: "em-andamento" }) },
    { label: "Prontos ou em entrega", value: handoff.count ?? 0, href: adminOrdersHref({ tab: "em-andamento" }) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-heading text-2xl font-semibold">Visão geral</h1>
      <ul className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <li key={card.label}>
            <Link
              href={card.href}
              className="flex h-full flex-col gap-2 rounded-xl border bg-background p-5 transition-colors hover:border-primary"
            >
              <span className="text-sm text-muted-foreground">{card.label}</span>
              <span className={card.highlight && card.value > 0 ? "text-3xl font-semibold text-primary" : "text-3xl font-semibold"}>
                {card.value}
              </span>
              <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary">
                Ver pedidos <ArrowRight className="size-3.5" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {/* Fase 8: indicadores por papel (vendas, ticket médio etc.). */}
    </div>
  );
}
