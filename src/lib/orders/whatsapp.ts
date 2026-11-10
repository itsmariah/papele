import type { Json } from "@/lib/supabase/database.types";
import { formatCents } from "@/lib/format";
import { addressLines } from "./format";
import type { FulfillmentMethod } from "./labels";

export type WhatsAppOrder = {
  number: number;
  customerName: string;
  fulfillment: FulfillmentMethod;
  deliveryAddress: Json | null;
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  totalCents: number;
  notes: string | null;
  items: { name: string; quantity: number; lineTotalCents: number }[];
};

/** Texto do pedido para o WhatsApp — sempre gerado a partir do pedido SALVO. */
export function orderWhatsAppText(order: WhatsAppOrder, orderUrl: string) {
  const lines = [
    `Olá! Acabei de fazer o pedido *#${order.number}* pelo site.`,
    "",
    ...order.items.map((i) => `• ${i.quantity}× ${i.name} — ${formatCents(i.lineTotalCents)}`),
    "",
    `Subtotal: ${formatCents(order.subtotalCents)}`,
  ];
  if (order.fulfillment === "delivery") {
    lines.push(`Entrega: ${order.deliveryFeeCents === 0 ? "grátis" : formatCents(order.deliveryFeeCents)}`);
  }
  if (order.discountCents > 0) lines.push(`Desconto: −${formatCents(order.discountCents)}`);
  lines.push(`*Total: ${formatCents(order.totalCents)}*`, "");

  if (order.fulfillment === "delivery") {
    lines.push("*Entregar em:*", ...(addressLines(order.deliveryAddress) ?? []));
  } else {
    lines.push("*Vou retirar na loja.*");
  }
  if (order.notes) lines.push("", `Observações: ${order.notes}`);
  lines.push("", `Nome: ${order.customerName}`, `Pedido: ${orderUrl}`);
  return lines.join("\n");
}

/** Link wa.me para o número da loja (só dígitos, com DDI), ou `null` se não configurado. */
export function whatsAppUrl(storeNumber: string | null | undefined, text: string) {
  const digits = storeNumber?.replace(/\D/g, "");
  if (!digits || digits.length < 12) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
