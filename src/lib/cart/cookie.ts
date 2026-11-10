import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";

/**
 * Carrinho em cookie httpOnly: guarda só [productId, quantidade].
 * Preço, nome e estoque são sempre lidos do banco — o cookie não é confiável
 * e qualquer valor inválido é descartado na leitura.
 */
const COOKIE_NAME = "papele_cart";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
export const MAX_CART_LINES = 50;
export const MAX_LINE_QUANTITY = 99;

export type CartLine = { productId: string; quantity: number };

const lineSchema = z.tuple([z.uuid(), z.int().min(1).max(MAX_LINE_QUANTITY)]);

export async function readCart(): Promise<CartLine[]> {
  const raw = (await cookies()).get(COOKIE_NAME)?.value;
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const lines = new Map<string, number>();
  for (const entry of parsed.slice(0, MAX_CART_LINES)) {
    const line = lineSchema.safeParse(entry);
    if (!line.success) continue;
    const [productId, quantity] = line.data;
    const id = productId.toLowerCase();
    lines.set(id, Math.min((lines.get(id) ?? 0) + quantity, MAX_LINE_QUANTITY));
  }
  return [...lines].map(([productId, quantity]) => ({ productId, quantity }));
}

/** Só pode ser chamado em Server Actions / Route Handlers. */
export async function writeCart(lines: CartLine[]) {
  const store = await cookies();
  const clean = lines.filter((l) => l.quantity > 0).slice(0, MAX_CART_LINES);
  if (clean.length === 0) {
    store.delete(COOKIE_NAME);
    return;
  }
  store.set(COOKIE_NAME, JSON.stringify(clean.map((l) => [l.productId, l.quantity])), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearCart() {
  (await cookies()).delete(COOKIE_NAME);
}

export async function cartItemCount() {
  return (await readCart()).reduce((sum, l) => sum + l.quantity, 0);
}
