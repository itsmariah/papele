import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Categorias e subcategorias da loja (inclusive inativas) para os selects do painel. */
export async function getCatalogOptions(supabase: Supabase, storeId: string) {
  const [{ data: categories }, { data: subcategories }] = await Promise.all([
    supabase.from("categories").select("id, name, active").eq("store_id", storeId).order("position").order("name"),
    supabase.from("subcategories").select("id, name, category_id, active").eq("store_id", storeId).order("position").order("name"),
  ]);
  return {
    categories: (categories ?? []).map((c) => ({ id: c.id, name: c.active ? c.name : `${c.name} (inativa)` })),
    subcategories: (subcategories ?? []).map((s) => ({
      id: s.id,
      name: s.active ? s.name : `${s.name} (inativa)`,
      categoryId: s.category_id,
    })),
  };
}
