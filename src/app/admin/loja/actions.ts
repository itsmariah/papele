"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { requirePermission } from "@/lib/auth/session";
import { getCurrentStore } from "@/lib/store";
import { STORE_ADDRESS_MAX, STORE_SETTINGS_TAG } from "@/lib/store-settings";
import { createClient } from "@/lib/supabase/server";

const addressSchema = z
  .string()
  .trim()
  .min(1, "Informe o endereço da loja.")
  .max(STORE_ADDRESS_MAX, `Use no máximo ${STORE_ADDRESS_MAX} caracteres.`);

export async function saveStoreAddressAction(address: string): Promise<ActionResult> {
  await requirePermission("store.settings");
  const parsed = addressSchema.safeParse(address);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Endereço inválido." };

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  // O RLS só deixa o proprietário alterar; sem permissão, nenhuma linha volta.
  const { data, error } = await supabase
    .from("store_settings")
    .update({ address: parsed.data })
    .eq("store_id", store.id)
    .select("store_id");
  if (error || !data?.length) {
    if (error) console.error("save_store_address", error);
    return { ok: false, error: "Não foi possível salvar agora. Tente novamente." };
  }

  updateTag(STORE_SETTINGS_TAG);
  revalidatePath("/admin/loja");
  return { ok: true, message: "Endereço atualizado." };
}
