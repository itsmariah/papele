import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, MessageCircle } from "lucide-react";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { formatCents, formatDateTime, formatPhone, formatTime } from "@/lib/format";
import { addressLines, isReservationActive } from "@/lib/orders/format";
import { FULFILLMENT_LABELS, ORDER_STATUS_LABELS } from "@/lib/orders/labels";
import { customerWhatsAppHref } from "@/lib/orders/whatsapp";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { InternalNoteForm } from "./internal-note-form";
import { OrderActions } from "./order-actions";

type Props = {
  params: Promise<{ numero: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Pedido #${(await params).numero}` };
}

export default async function AdminOrderPage({ params, searchParams }: Props) {
  const { role } = await requirePermission("orders.view");
  const { numero } = await params;
  if (!/^\d{1,12}$/.test(numero)) notFound();
  // Volta para a lista com a mesma aba/busca/página de onde veio (só aceita a própria lista).
  const from = (await searchParams).de;
  const backHref = typeof from === "string" && /^\/admin\/pedidos(\?[^\s]*)?$/.test(from) ? from : "/admin/pedidos";

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { data: order } = await supabase
    .from("orders")
    .select(
      `id, number, status, fulfillment, customer_name, customer_phone, customer_email, delivery_address,
       subtotal_cents, delivery_fee_cents, discount_cents, total_cents, customer_notes, created_at, reserved_until,
       order_items(id, product_id, product_name, product_sku, quantity, unit_price_cents, line_total_cents),
       order_status_history(id, status, changed_by, note, created_at),
       order_internal_notes(id, author_id, body, created_at)`,
    )
    .eq("store_id", store.id)
    .eq("number", Number(numero))
    .order("created_at", { referencedTable: "order_status_history" })
    .order("created_at", { referencedTable: "order_internal_notes" })
    .maybeSingle();
  if (!order) notFound();

  // Nomes de quem mudou status / escreveu notas (perfis são visíveis para a equipe).
  const peopleIds = [
    ...new Set(
      [...order.order_status_history.map((h) => h.changed_by), ...order.order_internal_notes.map((n) => n.author_id)].filter(
        (id): id is string => Boolean(id),
      ),
    ),
  ];
  const { data: people } = peopleIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", peopleIds)
    : { data: [] };
  const nameOf = (id: string | null) => people?.find((p) => p.id === id)?.full_name || "Equipe";

  const customerWhatsApp = customerWhatsAppHref({
    customerPhone: order.customer_phone,
    customerName: order.customer_name,
    number: order.number,
    storeName: store.name,
  });
  const awaiting = order.status === "awaiting_confirmation";
  const reservedUntil = order.reserved_until ? new Date(order.reserved_until) : null;
  const canUpdate = can(role, "orders.update_status");
  const delivery = addressLines(order.delivery_address);

  return (
    <div className="flex flex-col gap-5">
      <Link href={backHref} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" /> Pedidos
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Pedido #{order.number}</h1>
          <p className="text-sm text-muted-foreground">
            {formatDateTime(order.created_at)} · {FULFILLMENT_LABELS[order.fulfillment]}
          </p>
        </div>
        <OrderStatusBadge status={order.status} className="text-sm" />
      </div>

      {awaiting && (
        <p className="rounded-lg border bg-background px-4 py-3 text-sm" role="status">
          {isReservationActive(reservedUntil)
            ? `Estoque reservado até ${formatTime(reservedUntil)}.`
            : "A reserva de estoque expirou: ao confirmar, o sistema confere se ainda há unidades disponíveis."}
        </p>
      )}

      {canUpdate && <OrderActions orderId={order.id} status={order.status} fulfillment={order.fulfillment} />}

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-5">
          <section className="rounded-xl border bg-background">
            <h2 className="border-b px-4 py-3 font-medium">Itens</h2>
            <ul className="divide-y">
              {order.order_items.map((i) => (
                <li key={i.id} className="flex justify-between gap-4 px-4 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold">{i.quantity}×</span> {i.product_name}
                    <span className="block text-xs text-muted-foreground">
                      {formatCents(i.unit_price_cents)} cada{i.product_sku ? ` · Cód. ${i.product_sku}` : ""}
                      {!i.product_id && " · produto removido do catálogo"}
                    </span>
                  </span>
                  <span className="shrink-0 font-medium">
                    {formatCents(i.line_total_cents ?? i.unit_price_cents * i.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="flex flex-col gap-1.5 border-t px-4 py-3 text-sm">
              <Row label="Subtotal" value={formatCents(order.subtotal_cents)} />
              {order.fulfillment === "delivery" && <Row label="Entrega" value={formatCents(order.delivery_fee_cents)} />}
              {order.discount_cents > 0 && <Row label="Desconto" value={`−${formatCents(order.discount_cents)}`} />}
              <div className="flex justify-between border-t pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatCents(order.total_cents)}</dd>
              </div>
            </dl>
          </section>

          {order.customer_notes && (
            <section className="rounded-xl border bg-background p-4 text-sm">
              <h2 className="mb-1 font-medium">Observações do cliente</h2>
              <p className="whitespace-pre-line text-muted-foreground">{order.customer_notes}</p>
            </section>
          )}

          <section className="flex flex-col gap-3 rounded-xl border bg-background p-4 text-sm">
            <h2 className="font-medium">Observações internas</h2>
            <p className="-mt-2 text-xs text-muted-foreground">Visíveis só para a equipe.</p>
            {order.order_internal_notes.length > 0 && (
              <ul className="flex flex-col gap-3">
                {order.order_internal_notes.map((n) => (
                  <li key={n.id} className="rounded-lg bg-muted/50 px-3 py-2">
                    <p className="whitespace-pre-line">{n.body}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {nameOf(n.author_id)} · {formatDateTime(n.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {canUpdate && <InternalNoteForm orderId={order.id} />}
          </section>
        </div>

        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-2 rounded-xl border bg-background p-4 text-sm">
            <h2 className="font-medium">Cliente</h2>
            <p>{order.customer_name}</p>
            <p className="text-muted-foreground">{formatPhone(order.customer_phone)}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {customerWhatsApp && (
                <Button size="sm" nativeButton={false} render={<a href={customerWhatsApp} target="_blank" rel="noopener noreferrer" />}>
                  <MessageCircle /> WhatsApp
                </Button>
              )}
              <Button size="sm" variant="outline" nativeButton={false} render={<a href={`mailto:${order.customer_email}`} />}>
                <Mail /> E-mail
              </Button>
            </div>
          </section>

          <section className="rounded-xl border bg-background p-4 text-sm">
            <h2 className="mb-2 font-medium">{FULFILLMENT_LABELS[order.fulfillment]}</h2>
            {order.fulfillment === "delivery" ? (
              <address className="not-italic text-muted-foreground">
                {delivery?.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </address>
            ) : (
              <p className="text-muted-foreground">O cliente retira na loja.</p>
            )}
          </section>

          <section className="rounded-xl border bg-background p-4 text-sm">
            <h2 className="mb-3 font-medium">Histórico</h2>
            <ol className="flex flex-col gap-3 border-l pl-4">
              {order.order_status_history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-primary" aria-hidden />
                  <p className="font-medium">{ORDER_STATUS_LABELS[h.status]}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(h.created_at)} · {h.changed_by === null ? "Sistema" : nameOf(h.changed_by)}
                  </p>
                  {h.note && <p className="mt-1 text-muted-foreground">{h.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
