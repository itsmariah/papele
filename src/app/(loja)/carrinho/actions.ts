"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { MAX_CART_LINES, MAX_LINE_QUANTITY, readCart, writeCart } from "@/lib/cart/cookie";
import { getCurrentStore } from "@/lib/store";
import { createPublicClient } from "@/lib/supabase/public";

const productIdSchema = z.uuid().transform((id) => id.toLowerCase());
const quantitySchema = z.int().min(0).max(MAX_LINE_QUANTITY);
const INVALID = { ok: false, error: "Produto ou quantidade inválidos." } as const;

/** Estoque atual de um produto ativo da loja, ou `null` se não estiver à venda. */
async function stockOf(productId: string) {
  const store = await getCurrentStore();
  const { data } = await createPublicClient()
    .from("products")
    .select("stock_quantity")
    .eq("store_id", store.id)
    .eq("status", "active")
    .eq("id", productId)
    .maybeSingle();
  return data ? data.stock_quantity : null;
}

const unitsLabel = (n: number) => (n === 1 ? "1 unidade" : `${n} unidades`);

export async function addToCartAction(productId: string, quantity: number): Promise<ActionResult> {
  const id = productIdSchema.safeParse(productId);
  const qty = quantitySchema.min(1).safeParse(quantity);
  if (!id.success || !qty.success) return INVALID;

  const stock = await stockOf(id.data);
  if (stock === null) return { ok: false, error: "Este produto não está mais à venda." };
  if (stock <= 0) return { ok: false, error: "Produto esgotado." };

  const cart = await readCart();
  const current = cart.find((l) => l.productId === id.data);
  if (!current && cart.length >= MAX_CART_LINES) {
    return { ok: false, error: `O carrinho aceita até ${MAX_CART_LINES} produtos diferentes.` };
  }

  const wanted = (current?.quantity ?? 0) + qty.data;
  const limit = Math.min(stock, MAX_LINE_QUANTITY);
  const final = Math.min(wanted, limit);
  if (current?.quantity === final) {
    return { ok: false, error: `Você já tem ${unitsLabel(final)} no carrinho, o máximo disponível.` };
  }

  await writeCart(
    current
      ? cart.map((l) => (l.productId === id.data ? { ...l, quantity: final } : l))
      : [...cart, { productId: id.data, quantity: final }],
  );
  return {
    ok: true,
    message: final < wanted ? `Adicionado. Só temos ${unitsLabel(limit)}, então ajustamos a quantidade.` : "Adicionado ao carrinho.",
  };
}

/** Define a quantidade de um item (0 remove). */
export async function setCartQuantityAction(productId: string, quantity: number): Promise<ActionResult> {
  const id = productIdSchema.safeParse(productId);
  const qty = quantitySchema.safeParse(quantity);
  if (!id.success || !qty.success) return INVALID;

  const cart = await readCart();
  if (!cart.some((l) => l.productId === id.data)) return { ok: true };

  let final = qty.data;
  let message: string | undefined;
  if (final > 0) {
    const stock = await stockOf(id.data);
    if (stock !== null && stock > 0 && final > stock) {
      final = stock;
      message = `Só temos ${unitsLabel(stock)} deste produto.`;
    }
  }

  await writeCart(cart.map((l) => (l.productId === id.data ? { ...l, quantity: final } : l)));
  return { ok: true, message };
}

export async function removeFromCartAction(productId: string): Promise<ActionResult> {
  return setCartQuantityAction(productId, 0);
}

/** Remove itens indisponíveis e ajusta quantidades ao estoque atual. */
export async function fixCartAction(): Promise<ActionResult> {
  const cart = await readCart();
  if (cart.length === 0) return { ok: true };
  const store = await getCurrentStore();
  const { data, error } = await createPublicClient()
    .from("products")
    .select("id, stock_quantity")
    .eq("store_id", store.id)
    .eq("status", "active")
    .in("id", cart.map((l) => l.productId));
  if (error) return { ok: false, error: "Não foi possível atualizar o carrinho. Tente novamente." };

  const stock = new Map(data.map((p) => [p.id, p.stock_quantity]));
  await writeCart(cart.map((l) => ({ ...l, quantity: Math.min(l.quantity, Math.max(stock.get(l.productId) ?? 0, 0)) })));
  return { ok: true, message: "Carrinho atualizado com o estoque atual." };
}
