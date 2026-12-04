import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getStoreId } from "@/lib/catalog/queries";
import { formatStoreAddress } from "@/lib/orders/format";
import { createPublicClient } from "@/lib/supabase/public";

/** Tag das informações públicas da loja (endereço, contato, horário). Quem altera chama `updateTag(STORE_SETTINGS_TAG)`. */
export const STORE_SETTINGS_TAG = "store-settings";

export { STORE_ADDRESS_MAX, STORE_HOURS_MAX } from "@/lib/validation/store";

export type StoreInfo = {
  address: string | null;
  businessHours: string | null;
  /** Só dígitos, com DDI 55 (pronto para wa.me). */
  whatsappNumber: string | null;
  /** Telefone fixo, só dígitos (DDD + número). */
  phoneNumber: string | null;
  email: string | null;
  instagramUrl: string | null;
};

/** Endereço, contato e horário da loja para a vitrine, cacheados. Campos não configurados vêm `null`. */
export async function getStoreInfo(): Promise<StoreInfo> {
  "use cache";
  cacheLife("days");
  cacheTag(STORE_SETTINGS_TAG);
  const storeId = await getStoreId();
  const { data, error } = await createPublicClient()
    .from("store_settings")
    .select("address, business_hours, whatsapp_number, phone_number, contact_email, instagram_url")
    .eq("store_id", storeId)
    .maybeSingle();
  if (error) throw new Error(`Falha ao carregar as informações da loja: ${error.message}`);
  return {
    address: formatStoreAddress(data?.address),
    businessHours: data?.business_hours?.trim() || null,
    whatsappNumber: data?.whatsapp_number || null,
    phoneNumber: data?.phone_number || null,
    email: data?.contact_email || null,
    instagramUrl: data?.instagram_url || null,
  };
}
