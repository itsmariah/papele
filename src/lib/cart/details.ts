import "server-only";
import { getCurrentStore } from "@/lib/store";
import { createPublicClient, productImageUrl } from "@/lib/supabase/public";
import type { ProductImage } from "@/lib/catalog/queries";
import { getAvailableStock } from "@/lib/inventory";
import { currentPrice, PRICE_COLUMNS } from "@/lib/catalog/pricing";
import { readCart, type CartLine } from "./cookie";

export type CartIssue = "unavailable" | "out_of_stock" | "insufficient_stock";

export type CartItem = {
  productId: string;
  name: string;
  slug: string | null;
  image: ProductImage | null;
  /** Preço vigente (com promoção). O pedido recalcula no banco. */
  unitPriceCents: number;
  /** Preço normal, quando há promoção vigente. */
  regularPriceCents: number | null;
  quantity: number;
  lineTotalCents: number;
  /** Unidades disponíveis agora (só quando há problema de estoque). */
  available: number | null;
  issue: CartIssue | null;
};

export type CartDetails = {
  items: CartItem[];
  /** Soma só dos itens sem problema. Prévia: o pedido recalcula no banco. */
  subtotalCents: number;
  itemCount: number;
  hasIssues: boolean;
};

/** Junta o cookie do carrinho com preço/estoque atuais (sem cache). */
export async function getCartDetails(lines?: CartLine[]): Promise<CartDetails> {
  const cart = lines ?? (await readCart());
  if (cart.length === 0) return { items: [], subtotalCents: 0, itemCount: 0, hasIssues: false };

  const store = await getCurrentStore();
  const ids = cart.map((l) => l.productId);
  const [{ data, error }, availableStock] = await Promise.all([
    createPublicClient()
      .from("products")
      .select(`id, name, slug, ${PRICE_COLUMNS}, product_images(storage_path, alt_text, position)` as const)
      .eq("store_id", store.id)
      .eq("status", "active")
      .in("id", ids)
      .order("position", { referencedTable: "product_images" })
      .limit(1, { referencedTable: "product_images" }),
    getAvailableStock(ids),
  ]);
  if (error) throw new Error(`Falha ao carregar o carrinho: ${error.message}`);

  const products = new Map(data.map((p) => [p.id, p]));
  const items = cart.map((line): CartItem => {
    const p = products.get(line.productId);
    if (!p) {
      return {
        productId: line.productId,
        name: "Produto indisponível",
        slug: null,
        image: null,
        unitPriceCents: 0,
        regularPriceCents: null,
        quantity: line.quantity,
        lineTotalCents: 0,
        available: null,
        issue: "unavailable",
      };
    }
    // Disponível = estoque físico − reservas de pedidos ainda não confirmados.
    const stock = availableStock.get(p.id) ?? 0;
    const issue: CartIssue | null =
      stock <= 0 ? "out_of_stock" : stock < line.quantity ? "insufficient_stock" : null;
    const img = p.product_images[0];
    const price = currentPrice(p);
    return {
      productId: p.id,
      name: p.name,
      slug: p.slug,
      image: img ? { url: productImageUrl(img.storage_path), alt: img.alt_text || p.name } : null,
      unitPriceCents: price.priceCents,
      regularPriceCents: price.regularPriceCents,
      quantity: line.quantity,
      lineTotalCents: price.priceCents * line.quantity,
      available: issue ? Math.max(stock, 0) : null,
      issue,
    };
  });

  const valid = items.filter((i) => !i.issue);
  return {
    items,
    subtotalCents: valid.reduce((sum, i) => sum + i.lineTotalCents, 0),
    itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
    hasIssues: items.some((i) => i.issue),
  };
}
