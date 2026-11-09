import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getServerEnv } from "@/lib/env.server";

/**
 * Resolve a loja atual a partir do STORE_SLUG do servidor.
 * O store_id NUNCA vem do navegador (spec §12).
 */
export const getCurrentStore = cache(async () => {
  const { STORE_SLUG } = getServerEnv();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stores")
    .select("id, slug, name")
    .eq("slug", STORE_SLUG)
    .single();
  if (error || !data) throw new Error(`Loja "${STORE_SLUG}" não encontrada. Rodou o seed?`);
  return data;
});
