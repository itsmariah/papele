import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Cliente anônimo (sem cookies/sessão) para dados públicos da vitrine.
 * Como não depende da requisição, pode ser usado dentro de `"use cache"`.
 * Sempre enxerga o que um visitante enxerga: o RLS só libera produtos ativos.
 */
export function createPublicClient() {
  const env = getPublicEnv();
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** URL pública de um arquivo do bucket `product-images` (bucket público). */
export function productImageUrl(storagePath: string) {
  const { NEXT_PUBLIC_SUPABASE_URL } = getPublicEnv();
  const path = storagePath.split("/").map(encodeURIComponent).join("/");
  return `${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/${path}`;
}
