import "server-only";
import { createPublicClient } from "@/lib/supabase/public";

/** Mesmo critério de public.normalize_place(): minúsculas, sem acento, espaços únicos. */
export function normalizePlace(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

const zoneKey = (city: string, neighborhood: string) => `${normalizePlace(city)}|${normalizePlace(neighborhood)}`;

/**
 * Taxas de entrega por bairro, para a PRÉVIA do checkout.
 * O valor cobrado é recalculado pela função create_order no banco.
 */
export async function getDeliveryFeeLookup(storeId: string) {
  const { data, error } = await createPublicClient()
    .from("delivery_zones")
    .select("city, neighborhood, fee_cents")
    .eq("store_id", storeId)
    .eq("active", true);
  if (error) throw new Error(`Falha ao carregar as zonas de entrega: ${error.message}`);

  const fees = new Map(data.map((z) => [zoneKey(z.city, z.neighborhood), z.fee_cents]));
  return (address: { city: string; neighborhood: string }) => fees.get(zoneKey(address.city, address.neighborhood)) ?? null;
}
