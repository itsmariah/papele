import type { Json } from "@/lib/supabase/database.types";
import { formatCents, whatsAppDigits } from "@/lib/format";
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
  items: WhatsAppOrderItem[];
};

export type WhatsAppOrderItem = {
  name: string;
  quantity: number;
  lineTotalCents: number;
  /** Categoria gravada no pedido no momento da compra. */
  categoryName?: string | null;
  categoryPosition?: number | null;
};

const UNCATEGORIZED = "Outros";
const collator = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

/**
 * Agrupa os itens por categoria, na ordem das categorias da loja (posição, depois nome).
 * Itens em ordem alfabética dentro do grupo; sem categoria vão para "Outros", no fim.
 */
export function groupItemsByCategory<T extends WhatsAppOrderItem>(items: T[]) {
  const groups = new Map<string, { name: string; position: number; items: T[] }>();
  for (const item of items) {
    const name = item.categoryName?.trim() || UNCATEGORIZED;
    const position = item.categoryName?.trim() ? (item.categoryPosition ?? 0) : Number.POSITIVE_INFINITY;
    const group = groups.get(name) ?? { name, position, items: [] };
    group.items.push(item);
    groups.set(name, group);
  }
  return [...groups.values()]
    .sort((a, b) => a.position - b.position || collator.compare(a.name, b.name))
    .map((g) => ({ ...g, items: g.items.sort((a, b) => collator.compare(a.name, b.name)) }));
}

/** Texto do pedido para o WhatsApp — sempre gerado a partir do pedido SALVO. */
export function orderWhatsAppText(order: WhatsAppOrder, orderUrl: string) {
  const lines = [
    `Olá! Acabei de fazer o pedido *#${order.number}* pelo site.`,
    "",
    ...groupItemsByCategory(order.items).flatMap((group) => [
      `*${group.name}*`,
      ...group.items.map((i) => `• ${i.quantity}× ${i.name} — ${formatCents(i.lineTotalCents)}`),
      "",
    ]),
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

/** Link do WhatsApp do cliente com uma saudação sobre o pedido (painel). `null` se não houver telefone válido. */
export function customerWhatsAppHref(order: { customerPhone: string | null; customerName: string; number: number; storeName: string }) {
  const digits = whatsAppDigits(order.customerPhone);
  if (!digits) return null;
  const firstName = order.customerName.split(" ")[0];
  const text = `Olá, ${firstName}! Aqui é da ${order.storeName}, sobre o seu pedido #${order.number}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
