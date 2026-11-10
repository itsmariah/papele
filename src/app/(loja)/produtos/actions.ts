"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.uuid();

/**
 * Marca/desmarca um favorito. O RLS garante que o usuário só mexe nos próprios
 * favoritos e só favorita produtos ativos.
 */
export async function setFavoriteAction(productId: string, favorite: boolean): Promise<ActionResult> {
  if (!idSchema.safeParse(productId).success || typeof favorite !== "boolean") {
    return { ok: false, error: "Produto inválido." };
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return { ok: false, error: "Entre na sua conta para favoritar." };

  const { error } = favorite
    ? await supabase.from("favorites").insert({ user_id: user.id, product_id: productId })
    : await supabase.from("favorites").delete().eq("user_id", user.id).eq("product_id", productId);

  // 23505: já estava favoritado (clique duplo / outra aba) — o estado final é o desejado.
  if (error && error.code !== "23505") {
    return { ok: false, error: "Não foi possível atualizar seus favoritos. Tente novamente." };
  }

  revalidatePath("/conta/favoritos");
  return { ok: true };
}
