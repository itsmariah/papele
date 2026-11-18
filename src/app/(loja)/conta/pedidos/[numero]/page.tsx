import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck, MessageCircle, Store } from "lucide-react";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { formatCents } from "@/lib/format";
import { addressLines, formatStoreAddress, isReservationActive } from "@/lib/orders/format";
import { FULFILLMENT_LABELS } from "@/lib/orders/labels";
import { orderWhatsAppText, whatsAppUrl } from "@/lib/orders/whatsapp";
import { getOrigin } from "@/lib/request";
import { createClient } from "@/lib/supabase/server";

type Props = {
  params: Promise<{ numero: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { numero } = await params;
  return { title: `Pedido #${numero}` };
}

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short", timeZone: "America/Fortaleza" });
const timeFormat = new Intl.DateTimeFormat("pt-BR", { timeStyle: "short", timeZone: "America/Fortaleza" });

export default async function OrderPage({ params, searchParams }: Props) {
  const { numero } = await params;
  const user = await requireUser(`/conta/pedidos/${numero}`);
  if (!/^\d{1,12}$/.test(numero)) notFound();

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "number, status, fulfillment, customer_name, delivery_address, subtotal_cents, delivery_fee_cents, discount_cents, total_cents, customer_notes, created_at, reserved_until, store_id, order_items(product_name, quantity, unit_price_cents, line_total_cents, category_name, category_position)",
    )
    .eq("number", Number(numero))
    .eq("user_id", user.id)
    .maybeSingle();
  if (!order) notFound();

  const [{ data: settings }, origin, sp] = await Promise.all([
    supabase.from("store_settings").select("whatsapp_number, address").eq("store_id", order.store_id).maybeSingle(),
    getOrigin(),
    searchParams,
  ]);

  const items = order.order_items.map((i) => ({
    name: i.product_name,
    quantity: i.quantity,
    unitPriceCents: i.unit_price_cents,
    lineTotalCents: i.line_total_cents ?? i.unit_price_cents * i.quantity,
    categoryName: i.category_name,
    categoryPosition: i.category_position,
  }));
  const whatsapp = whatsAppUrl(
    settings?.whatsapp_number,
    orderWhatsAppText(
      {
        number: order.number,
        customerName: order.customer_name,
        fulfillment: order.fulfillment,
        deliveryAddress: order.delivery_address,
        subtotalCents: order.subtotal_cents,
        deliveryFeeCents: order.delivery_fee_cents,
        discountCents: order.discount_cents,
        totalCents: order.total_cents,
        notes: order.customer_notes,
        items,
      },
      `${origin}/conta/pedidos/${order.number}`,
    ),
  );
  const isNew = sp.novo === "1";
  const awaiting = order.status === "awaiting_confirmation";
  const delivery = addressLines(order.delivery_address);
  const pickup = formatStoreAddress(settings?.address);
  // A página já é dinâmica (sessão lida acima), então ler o relógio aqui é seguro.
  const reservedUntil = order.reserved_until ? new Date(order.reserved_until) : null;
  const reservationActive = awaiting && isReservationActive(reservedUntil);

  return (
    <div className="space-y-6">
      <Link href="/conta/pedidos" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" /> Pedidos
      </Link>

      {isNew && (
        <Alert>
          <CircleCheck />
          <AlertTitle>Pedido #{order.number} registrado!</AlertTitle>
          <AlertDescription>
            Agora envie o resumo pelo WhatsApp: a loja confirma a disponibilidade, a forma de pagamento e o prazo.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl font-semibold">Pedido #{order.number}</h2>
          <p className="text-sm text-muted-foreground">{dateFormat.format(new Date(order.created_at))}</p>
        </div>
        <OrderStatusBadge status={order.status} className="text-sm" />
      </div>

      {awaiting && (
        <p className="text-sm text-muted-foreground" role="status">
          {reservationActive
            ? `Separamos seus itens até ${timeFormat.format(reservedUntil as Date)}. Envie o pedido pelo WhatsApp para a loja confirmar.`
            : "O prazo de reserva dos itens terminou, mas seu pedido continua valendo: a loja confirma conforme o estoque disponível."}
        </p>
      )}

      {awaiting &&
        (whatsapp ? (
          <Button size="lg" nativeButton={false} render={<a href={whatsapp} target="_blank" rel="noopener noreferrer" />}>
            <MessageCircle /> Enviar pedido pelo WhatsApp
          </Button>
        ) : (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            O WhatsApp da loja ainda não foi configurado. Seu pedido está salvo e a loja entrará em contato.
          </p>
        ))}

      <section className="rounded-xl border">
        <ul className="divide-y">
          {items.map((i, idx) => (
            <li key={idx} className="flex justify-between gap-4 px-4 py-3 text-sm">
              <span className="min-w-0">
                <span className="text-muted-foreground">{i.quantity}×</span> {i.name}
                <span className="block text-xs text-muted-foreground">{formatCents(i.unitPriceCents)} cada</span>
              </span>
              <span className="shrink-0 font-medium">{formatCents(i.lineTotalCents)}</span>
            </li>
          ))}
        </ul>
        <dl className="flex flex-col gap-2 border-t px-4 py-3 text-sm">
          <Row label="Subtotal" value={formatCents(order.subtotal_cents)} />
          {order.fulfillment === "delivery" && (
            <Row label="Entrega" value={order.delivery_fee_cents === 0 ? "Grátis" : formatCents(order.delivery_fee_cents)} />
          )}
          {order.discount_cents > 0 && <Row label="Desconto" value={`−${formatCents(order.discount_cents)}`} />}
          <div className="flex justify-between border-t pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatCents(order.total_cents)}</dd>
          </div>
        </dl>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border p-4 text-sm">
          <h3 className="mb-2 font-medium">{FULFILLMENT_LABELS[order.fulfillment]}</h3>
          {order.fulfillment === "delivery" ? (
            <address className="not-italic text-muted-foreground">
              {delivery?.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </address>
          ) : (
            <p className="flex gap-2 whitespace-pre-line text-muted-foreground">
              <Store className="size-4 shrink-0" aria-hidden /> {pickup ?? "Endereço informado pela loja no WhatsApp."}
            </p>
          )}
        </div>
        {order.customer_notes && (
          <div className="rounded-xl border p-4 text-sm">
            <h3 className="mb-2 font-medium">Observações</h3>
            <p className="whitespace-pre-line text-muted-foreground">{order.customer_notes}</p>
          </div>
        )}
      </section>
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
