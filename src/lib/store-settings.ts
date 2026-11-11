import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getStoreId } from "@/lib/catalog/queries";
import { formatStoreAddress } from "@/lib/orders/format";
import { createPublicClient } from "@/lib/supabase/public";

/** Tag das informações públicas da loja (endereço etc.). Quem altera chama `updateTag(STORE_SETTINGS_TAG)`. */
export const STORE_SETTINGS_TAG = "store-settings";

export const STORE_ADDRESS_MAX = 300;

/** Endereço da loja para a vitrine (rodapé), cacheado. `null` se ainda não configurado. */
export async function getStoreAddress(): Promise<string | null> {
  "use cache";
  cacheLife("days");
  cacheTag(STORE_SETTINGS_TAG);
  const storeId = await getStoreId();
  const { data, error } = await createPublicClient()
    .from("store_settings")
    .select("address")
    .eq("store_id", storeId)
    .maybeSingle();
  if (error) throw new Error(`Falha ao carregar o endereço da loja: ${error.message}`);
  return formatStoreAddress(data?.address);
}
