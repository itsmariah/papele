import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, MessageCircle } from "lucide-react";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/session";
import { formatCents, formatDateTime, formatPhone, whatsAppDigits } from "@/lib/format";
import { FULFILLMENT_LABELS } from "@/lib/orders/labels";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Cliente" };

type Props = { params: Promise<{ id: string }> };

export default async function CustomerPage({ params }: Props) {
  await requirePermission("customers.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const [{ data: rows }, { data: addresses }, { data: orders }] = await Promise.all([
    supabase.rpc("staff_customers", { p_store_id: store.id, p_user_id: id, p_limit: 1 }),
    supabase
      .from("customer_addresses")
      .select("id, label, cep, street, number, complement, neighborhood, city, state, reference, is_default")
      .eq("user_id", id)
      .order("is_default", { ascending: false }),
    supabase
      .from("orders")
      .select("number, status, fulfillment, total_cents, created_at")
      .eq("store_id", store.id)
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const customer = rows?.[0];
  if (!customer) notFound();

  const digits = whatsAppDigits(customer.phone);
  const firstName = customer.full_name.split(" ")[0] || "";

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/clientes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" /> Clientes
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold">{customer.full_name || "Sem nome"}</h1>
          <p className="text-sm text-muted-foreground">Cliente desde {formatDateTime(customer.created_at).split(" ")[0]}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {digits && (
            <Button
              size="sm"
              nativeButton={false}
              render={
                <a
                  href={`https://wa.me/${digits}?text=${encodeURIComponent(`Olá, ${firstName}! Aqui é da ${store.name}.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <MessageCircle /> WhatsApp
            </Button>
          )}
          <Button size="sm" variant="outline" nativeButton={false} render={<a href={`mailto:${customer.email}`} />}>
            <Mail /> E-mail
          </Button>
        </div>
      </div>

      <dl className="grid gap-4 sm:grid-cols-4">
        <Stat label="E-mail" value={customer.email} />
        <Stat label="WhatsApp" value={customer.phone ? formatPhone(customer.phone) : "—"} />
        <Stat label="Pedidos" value={String(customer.orders_count)} />
        <Stat label="Total gasto" value={formatCents(Number(customer.spent_cents))} hint="sem cancelados" />
      </dl>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <section className="rounded-xl border bg-background" aria-labelledby="pedidos-cliente">
          <h2 id="pedidos-cliente" className="border-b px-4 py-3 font-medium">
            Pedidos
          </h2>
          {!orders?.length ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">Nenhum pedido ainda.</p>
          ) : (
            <ul className="divide-y">
              {orders.map((o) => (
                <li key={o.number}>
                  <Link href={`/admin/pedidos/${o.number}`} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-accent/30">
                    <span className="flex-1">
                      <span className="font-semibold text-primary">#{o.number}</span>
                      <span className="block text-xs text-muted-foreground">
                        {formatDateTime(o.created_at)} · {FULFILLMENT_LABELS[o.fulfillment]}
                      </span>
                    </span>
                    <span className="font-medium">{formatCents(o.total_cents)}</span>
                    <OrderStatusBadge status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-3 rounded-xl border bg-background p-4 text-sm" aria-labelledby="enderecos-cliente">
          <h2 id="enderecos-cliente" className="font-medium">
            Endereços
          </h2>
          {!addresses?.length ? (
            <p className="text-muted-foreground">Nenhum endereço salvo.</p>
          ) : (
            addresses.map((a) => (
              <address key={a.id} className="rounded-lg bg-muted/50 px-3 py-2 not-italic">
                <span className="font-medium">
                  {a.label}
                  {a.is_default && <span className="ml-2 text-xs text-muted-foreground">padrão</span>}
                </span>
                <span className="block text-muted-foreground">
                  {a.street}, {a.number} — {a.complement}
                </span>
                <span className="block text-muted-foreground">
                  {a.neighborhood}, {a.city}/{a.state} · CEP {a.cep.replace(/^(\d{5})(\d{3})$/, "$1-$2")}
                </span>
                <span className="block text-xs text-muted-foreground">Referência: {a.reference}</span>
              </address>
            ))
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 rounded-xl border bg-background p-4">
      <dt className="text-xs text-muted-foreground">
        {label}
        {hint && <span className="ml-1">({hint})</span>}
      </dt>
      <dd className="mt-1 truncate font-semibold" title={value}>
        {value}
      </dd>
    </div>
  );
}
