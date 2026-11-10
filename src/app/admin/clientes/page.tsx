import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import { EmptyState } from "@/components/catalog/empty-state";
import { PaginationNav } from "@/components/pagination-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requirePermission } from "@/lib/auth/session";
import { formatCents, formatDateTime, formatPhone } from "@/lib/format";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Clientes" };

const PAGE_SIZE = 30;
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function hrefFor(q: string, page: number) {
  const p = new URLSearchParams();
  if (q) p.set("busca", q);
  if (page > 1) p.set("pagina", String(page));
  const qs = p.toString();
  return qs ? `/admin/clientes?${qs}` : "/admin/clientes";
}

export default async function CustomersPage({ searchParams }: Props) {
  await requirePermission("customers.view");
  const sp = await searchParams;
  const q = (first(sp.busca) ?? "").trim().slice(0, 80);
  const rawPage = Number.parseInt(first(sp.pagina) ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, 1000) : 1;

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { data, error } = await supabase.rpc("staff_customers", {
    p_store_id: store.id,
    p_search: q || undefined,
    p_limit: PAGE_SIZE,
    p_offset: (page - 1) * PAGE_SIZE,
  });
  if (error) console.error("staff_customers", error);
  const customers = data ?? [];
  const pageCount = Math.ceil((customers[0]?.total_count ?? 0) / PAGE_SIZE);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Clientes</h1>
          <p className="text-sm text-muted-foreground">Dados pessoais: use só para atender pedidos (LGPD).</p>
        </div>
        <Form action="/admin/clientes" className="flex w-full max-w-sm gap-2" role="search">
          <label htmlFor="busca-cliente" className="sr-only">
            Buscar por nome, e-mail ou telefone
          </label>
          <Input id="busca-cliente" name="busca" type="search" defaultValue={q} placeholder="Nome, e-mail ou telefone" />
          <Button type="submit" variant="outline" size="icon-lg" aria-label="Buscar">
            <Search />
          </Button>
        </Form>
      </div>

      {customers.length === 0 ? (
        <EmptyState icon={Users} title={q ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado ainda"} />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-background">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Contato</th>
                <th className="px-4 py-3 text-right font-medium">Pedidos</th>
                <th className="hidden px-4 py-3 text-right font-medium sm:table-cell">Total gasto</th>
                <th className="hidden px-4 py-3 font-medium lg:table-cell">Último pedido</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {customers.map((c) => (
                <tr key={c.user_id} className="hover:bg-accent/30">
                  <td className="px-4 py-3">
                    <Link href={`/admin/clientes/${c.user_id}`} className="font-medium hover:text-primary">
                      {c.full_name || "Sem nome"}
                    </Link>
                    {c.is_staff && (
                      <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">equipe</span>
                    )}
                    <span className="block text-xs text-muted-foreground">desde {formatDateTime(c.created_at).split(" ")[0]}</span>
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    <span className="block">{c.email}</span>
                    {c.phone && <span className="text-xs text-muted-foreground">{formatPhone(c.phone)}</span>}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.orders_count}</td>
                  <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">{formatCents(Number(c.spent_cents))}</td>
                  <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">
                    {c.last_order_at ? formatDateTime(c.last_order_at) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PaginationNav page={page} pageCount={pageCount} hrefFor={(p) => hrefFor(q, p)} />
    </div>
  );
}
