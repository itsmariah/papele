"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { clearCart, readCart } from "@/lib/cart/cookie";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

const placeOrderSchema = z.discriminatedUnion("fulfillment", [
  z.object({ fulfillment: z.literal("pickup"), notes: z.string().trim().max(500).optional() }),
  z.object({
    fulfillment: z.literal("delivery"),
    addressId: z.uuid("Escolha um endereço de entrega."),
    notes: z.string().trim().max(500).optional(),
  }),
]);
export type PlaceOrderInput = z.input<typeof placeOrderSchema>;

const units = (n: string | undefined) => (n === "1" ? "1 unidade" : `${n ?? "0"} unidades`);

/** Mensagens para os códigos de erro lançados por public.create_order. */
function orderError(error: { message: string; details?: string | null; hint?: string | null }): string {
  const name = error.details ? `“${error.details}”` : "Um produto";
  switch (error.message) {
    case "not_authenticated":
      return "Sua sessão expirou. Entre novamente.";
    case "empty_cart":
      return "Seu carrinho está vazio.";
    case "too_many_items":
    case "invalid_items":
      return "Há itens inválidos no carrinho. Revise o carrinho e tente de novo.";
    case "notes_too_long":
      return "As observações podem ter até 500 caracteres.";
    case "missing_contact":
      return "Complete seu nome e WhatsApp em Minha conta antes de finalizar.";
    case "address_not_found":
      return "Endereço não encontrado. Escolha outro endereço.";
    case "delivery_unavailable":
      return `Ainda não entregamos no bairro ${error.details ?? "escolhido"}. Escolha outro endereço ou retire na loja.`;
    case "product_unavailable":
      return `${name} não está mais à venda. Revise o carrinho.`;
    case "out_of_stock":
      return error.hint === "0"
        ? `${name} esgotou. Revise o carrinho.`
        : `${name}: só temos ${units(error.hint ?? undefined)}. Revise o carrinho.`;
    default:
      return "Não foi possível criar o pedido agora. Tente novamente.";
  }
}

export async function placeOrderAction(input: PlaceOrderInput): Promise<ActionResult> {
  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "Sua sessão expirou. Entre novamente." };

  // Itens vêm do cookie do servidor; preços, frete e estoque são recalculados no banco.
  const cart = await readCart();
  if (cart.length === 0) return { ok: false, error: "Seu carrinho está vazio." };
  const store = await getCurrentStore();

  const { data, error } = await supabase
    .rpc("create_order", {
      p_store_id: store.id,
      p_items: cart.map((l) => ({ product_id: l.productId, quantity: l.quantity })),
      p_fulfillment: parsed.data.fulfillment,
      p_address_id: parsed.data.fulfillment === "delivery" ? parsed.data.addressId : undefined,
      p_notes: parsed.data.notes || undefined,
    })
    .single();

  if (error || !data) {
    if (error && !["P0001", "42501"].includes(error.code)) console.error("create_order", error);
    return { ok: false, error: error ? orderError(error) : "Não foi possível criar o pedido agora." };
  }

  await clearCart();
  redirect(`/conta/pedidos/${data.new_order_number}?novo=1`);
}
