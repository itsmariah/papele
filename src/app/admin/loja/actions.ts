"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { invalid, type ActionResult } from "@/lib/actions";
import { requirePermission } from "@/lib/auth/session";
import { onlyDigits } from "@/lib/format";
import { getCurrentStore } from "@/lib/store";
import { STORE_SETTINGS_TAG } from "@/lib/store-settings";
import { createClient } from "@/lib/supabase/server";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import {
  instagramUrl,
  instagramUsername,
  STORE_ADDRESS_MAX,
  STORE_HOURS_MAX,
  storeContactSchema,
  type StoreContactInput,
} from "@/lib/validation/store";

/** Grava na linha de configurações da loja atual. O RLS só deixa o proprietário alterar. */
async function updateStoreSettings(changes: TablesUpdate<"store_settings">, logLabel: string): Promise<boolean> {
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  // Sem permissão no banco, nenhuma linha volta.
  const { data, error } = await supabase
    .from("store_settings")
    .update(changes)
    .eq("store_id", store.id)
    .select("store_id");
  if (error || !data?.length) {
    if (error) console.error(logLabel, error);
    return false;
  }
  updateTag(STORE_SETTINGS_TAG);
  revalidatePath("/admin/loja");
  return true;
}

const SAVE_FAILED = "Não foi possível salvar agora. Tente novamente.";

const addressSchema = z
  .string()
  .trim()
  .min(1, "Informe o endereço da loja.")
  .max(STORE_ADDRESS_MAX, `Use no máximo ${STORE_ADDRESS_MAX} caracteres.`);

export async function saveStoreAddressAction(address: string): Promise<ActionResult> {
  await requirePermission("store.settings");
  const parsed = addressSchema.safeParse(address);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Endereço inválido." };
  if (!(await updateStoreSettings({ address: parsed.data }, "save_store_address"))) return { ok: false, error: SAVE_FAILED };
  return { ok: true, message: "Endereço atualizado." };
}

const hoursSchema = z
  .string()
  .trim()
  .min(1, "Informe o horário de funcionamento.")
  .max(STORE_HOURS_MAX, `Use no máximo ${STORE_HOURS_MAX} caracteres.`);

export async function saveStoreHoursAction(hours: string): Promise<ActionResult> {
  await requirePermission("store.settings");
  const parsed = hoursSchema.safeParse(hours);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Horário inválido." };
  if (!(await updateStoreSettings({ business_hours: parsed.data }, "save_store_hours"))) return { ok: false, error: SAVE_FAILED };
  return { ok: true, message: "Horário atualizado." };
}

export async function saveStoreContactAction(input: StoreContactInput): Promise<ActionResult> {
  await requirePermission("store.settings");
  const parsed = storeContactSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { whatsapp, phone, email, instagram } = parsed.data;
  const instagramUser = instagram ? instagramUsername(instagram) : null;

  const saved = await updateStoreSettings(
    {
      whatsapp_number: `55${onlyDigits(whatsapp)}`,
      phone_number: phone ? onlyDigits(phone) : null,
      contact_email: email || null,
      instagram_url: instagramUser ? instagramUrl(instagramUser) : null,
    },
    "save_store_contact",
  );
  if (!saved) return { ok: false, error: SAVE_FAILED };
  return { ok: true, message: "Contato atualizado." };
}
