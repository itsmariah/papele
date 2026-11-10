"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { MAX_CART_LINES, MAX_LINE_QUANTITY, readCart, writeCart } from "@/lib/cart/cookie";
import { getAvailableStock } from "@/lib/inventory";
import { getCurrentStore } from "@/lib/store";
import { createPublicClient } from "@/lib/supabase/public";

const productIdSchema = z.uuid().transform((id) => id.toLowerCase());
const quantitySchema = z.int().min(0).max(MAX_LINE_QUANTITY);
const INVALID = { ok: false, error: "Produto ou quantidade inválidos." } as const;

/** IDs de `ids` que são produtos ativos desta loja (o store_id vem do servidor). */
async function storeProductIds(ids: string[]) {
  const store = await getCurrentStore();
  const { data, error } = await createPublicClient()
    .from("products")
    .select("id")
    .eq("store_id", store.id)
    .eq("status", "active")
    .in("id", ids);
  if (error) throw new Error(`Falha ao consultar produtos: ${error.message}`);
  return new Set(data.map((p) => p.id));
}

/** Disponível agora (descontadas reservas) de um produto ativo da loja, ou `null` se não estiver à venda. */
async function stockOf(productId: string) {
  const [ids, stock] = await Promise.all([storeProductIds([productId]), getAvailableStock([productId])]);
  return ids.has(productId) ? (stock.get(productId) ?? 0) : null;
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
  const ids = cart.map((l) => l.productId);
  let stock: Map<string, number>;
  try {
    const [valid, available] = await Promise.all([storeProductIds(ids), getAvailableStock(ids)]);
    stock = new Map([...available].filter(([id]) => valid.has(id)));
  } catch {
    return { ok: false, error: "Não foi possível atualizar o carrinho. Tente novamente." };
  }
  await writeCart(cart.map((l) => ({ ...l, quantity: Math.min(l.quantity, Math.max(stock.get(l.productId) ?? 0, 0)) })));
  return { ok: true, message: "Carrinho atualizado com o estoque atual." };
}
