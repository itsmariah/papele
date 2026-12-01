import type { FulfillmentMethod, OrderStatus } from "./labels";

export type OrderStep = { status: "preparing" | "ready_for_pickup" | "out_for_delivery" | "completed"; label: string };

/**
 * Próximos passos permitidos (espelha public.advance_order; o banco é quem valida).
 * O último da lista é o passo principal.
 */
export function nextSteps(status: OrderStatus, fulfillment: FulfillmentMethod): OrderStep[] {
  const handoff: OrderStep =
    fulfillment === "pickup"
      ? { status: "ready_for_pickup", label: "Pronto para retirada" }
      : { status: "out_for_delivery", label: "Saiu para entrega" };
  switch (status) {
    case "confirmed":
      return [{ status: "preparing", label: "Em preparo" }, handoff];
    case "preparing":
      return [handoff];
    case "ready_for_pickup":
    case "out_for_delivery":
      return [{ status: "completed", label: "Concluir pedido" }];
    default:
      return [];
  }
}
