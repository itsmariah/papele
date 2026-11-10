import type { Database } from "@/lib/supabase/database.types";

export type OrderStatus = Database["public"]["Enums"]["order_status"];
export type FulfillmentMethod = Database["public"]["Enums"]["fulfillment_method"];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_confirmation: "Aguardando confirmação",
  confirmed: "Confirmado",
  preparing: "Em preparo",
  ready_for_pickup: "Pronto para retirada",
  out_for_delivery: "Saiu para entrega",
  completed: "Concluído",
  cancelled: "Cancelado",
};

export const ORDER_STATUS_TONE: Record<OrderStatus, string> = {
  awaiting_confirmation: "bg-amber-50 text-amber-800 ring-amber-600/20",
  confirmed: "bg-sky-50 text-sky-800 ring-sky-600/20",
  preparing: "bg-sky-50 text-sky-800 ring-sky-600/20",
  ready_for_pickup: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  out_for_delivery: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  completed: "bg-muted text-foreground ring-border",
  cancelled: "bg-muted text-muted-foreground ring-border",
};

export const FULFILLMENT_LABELS: Record<FulfillmentMethod, string> = {
  delivery: "Entrega",
  pickup: "Retirada na loja",
};
