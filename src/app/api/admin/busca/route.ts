import { NextResponse, type NextRequest } from "next/server";
import { can } from "@/lib/auth/permissions";
import { getStaffRole } from "@/lib/auth/session";
import { formatCents } from "@/lib/format";
import { escapeLike, orIlike } from "@/lib/orders/admin-filters";
import { ORDER_STATUS_LABELS } from "@/lib/orders/labels";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export type SearchHit = { href: string; title: string; detail: string };
export type SearchResults = { orders: SearchHit[]; products: SearchHit[]; customers: SearchHit[] };

const LIMIT = 5;

/**
 * Busca geral do painel (Ctrl+K): pedidos, produtos e clientes, cada grupo só
 * para quem tem a permissão daquele módulo. O RLS continua valendo (sessão do usuário).
 */
export async function GET(request: NextRequest) {
  const role = await getStaffRole();
  if (!role) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  const empty: SearchResults = { orders: [], products: [], customers: [] };
  if (q.length < 2 && !/^\d+$/.test(q)) return NextResponse.json(empty);

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);

  const orders = async (): Promise<SearchHit[]> => {
    if (!can(role, "orders.view")) return [];
    let query = supabase
      .from("orders")
      .select("number, customer_name, status, total_cents")
      .eq("store_id", store.id)
      .order("created_at", { ascending: false })
      .limit(LIMIT);
    query = /^\d{1,12}$/.test(q) ? query.eq("number", Number(q)) : query.ilike("customer_name", `%${escapeLike(q)}%`);
    const { data, error } = await query;
    if (error) console.error("search orders", error);
    return (data ?? []).map((o) => ({
      href: `/admin/pedidos/${o.number}`,
      title: `#${o.number} · ${o.customer_name}`,
      detail: `${ORDER_STATUS_LABELS[o.status]} · ${formatCents(o.total_cents)}`,
    }));
  };

  const products = async (): Promise<SearchHit[]> => {
    const filter = orIlike(["name", "sku"], q);
    if (!can(role, "catalog.view") || !filter) return [];
    const { data, error } = await supabase
      .from("products")
      .select("id, name, sku, stock_quantity, status")
      .eq("store_id", store.id)
      .or(filter)
      .order("name")
      .limit(LIMIT);
    if (error) console.error("search products", error);
    return (data ?? []).map((p) => ({
      href: `/admin/produtos/${p.id}`,
      title: p.name,
      detail: [p.sku, `${p.stock_quantity} un.`, p.status === "draft" ? "rascunho" : p.status === "archived" ? "arquivado" : null]
        .filter(Boolean)
        .join(" · "),
    }));
  };

  const customers = async (): Promise<SearchHit[]> => {
    if (!can(role, "customers.view")) return [];
    const { data, error } = await supabase.rpc("staff_customers", { p_store_id: store.id, p_search: q, p_limit: LIMIT });
    if (error) console.error("search customers", error);
    return (data ?? []).map((c) => ({
      href: `/admin/clientes/${c.user_id}`,
      title: c.full_name || c.email,
      detail: [c.email, `${c.orders_count} ${c.orders_count === 1 ? "pedido" : "pedidos"}`].join(" · "),
    }));
  };

  const [o, p, c] = await Promise.all([orders(), products(), customers()]);
  const body: SearchResults = { orders: o, products: p, customers: c };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
