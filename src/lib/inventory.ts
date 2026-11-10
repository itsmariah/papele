import "server-only";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * Estoque disponível agora (físico − reservas ativas), via public.available_stock.
 * Produtos inativos/inexistentes ficam fora do mapa. Sem cache: usado em carrinho/checkout.
 */
export async function getAvailableStock(productIds: string[]): Promise<Map<string, number>> {
  if (productIds.length === 0) return new Map();
  const { data, error } = await createPublicClient().rpc("available_stock", { p_product_ids: productIds.slice(0, 100) });
  if (error) throw new Error(`Falha ao consultar o estoque: ${error.message}`);
  return new Map(data.map((row) => [row.product_id, row.available]));
}
