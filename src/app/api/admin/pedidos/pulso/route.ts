import { NextResponse } from "next/server";
import { can } from "@/lib/auth/permissions";
import { getStaffRole } from "@/lib/auth/session";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export type OrdersPulse = {
  /** Pedidos aguardando confirmação. */
  awaiting: number;
  /** Número do pedido mais recente (para detectar pedido novo). */
  latestNumber: number | null;
};

/**
 * Consulta leve que o painel repete a cada poucos segundos para avisar de pedido novo.
 * Mesma autorização da lista de pedidos; o RLS continua valendo (sessão do usuário).
 */
export async function GET() {
  const role = await getStaffRole();
  if (!can(role, "orders.view")) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const [awaiting, latest] = await Promise.all([
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("store_id", store.id)
      .eq("status", "awaiting_confirmation"),
    supabase.from("orders").select("number").eq("store_id", store.id).order("number", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (awaiting.error || latest.error) {
    console.error("orders pulse", awaiting.error ?? latest.error);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }

  const body: OrdersPulse = { awaiting: awaiting.count ?? 0, latestNumber: latest.data?.number ?? null };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
