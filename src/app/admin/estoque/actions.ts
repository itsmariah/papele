"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { invalid } from "@/lib/actions";
import { requirePermission } from "@/lib/auth/session";
import { CATALOG_TAG } from "@/lib/catalog/queries";
import { createClient } from "@/lib/supabase/server";
import { stockAdjustmentSchema, type StockAdjustmentInput } from "@/lib/validation/catalog";

/** Entrada de mercadoria (+), perda ou correção de contagem (−). Fica no histórico. */
export async function adjustStockAction(productId: string, input: StockAdjustmentInput): Promise<ActionResult<{ stock: number }>> {
  await requirePermission("inventory.manage");
  if (!z.uuid().safeParse(productId).success) return { ok: false, error: "Produto inválido." };
  const parsed = stockAdjustmentSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("adjust_stock", {
    p_product_id: productId,
    p_delta: parsed.data.delta,
    p_note: parsed.data.note || undefined,
  });
  if (error) {
    if (error.message === "negative_stock") {
      return {
        ok: false,
        error: `O estoque não pode ficar negativo (atual: ${error.hint ?? "0"}).`,
        fieldErrors: { delta: ["Quantidade maior que o estoque atual."] },
      };
    }
    if (error.message === "forbidden") return { ok: false, error: "Você não tem permissão para ajustar o estoque." };
    console.error("adjust_stock", error);
    return { ok: false, error: "Não foi possível ajustar o estoque. Tente novamente." };
  }

  updateTag(CATALOG_TAG);
  revalidatePath("/admin", "layout");
  return { ok: true, data: { stock: data }, message: `Estoque atualizado: ${data} un.` };
}
