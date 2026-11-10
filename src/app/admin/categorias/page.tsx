import type { Metadata } from "next";
import { FolderTree } from "lucide-react";
import { EmptyState } from "@/components/catalog/empty-state";
import { can } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { CategoryCard, NewCategoryForm, type AdminCategory } from "./category-editor";

export const metadata: Metadata = { title: "Categorias" };

export default async function CategoriesPage() {
  const { role } = await requirePermission("catalog.view");
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);

  const [{ data: categories }, { data: subcategories }, { data: products }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug, description, position, active")
      .eq("store_id", store.id)
      .order("position")
      .order("name"),
    supabase
      .from("subcategories")
      .select("id, category_id, name, slug, position, active")
      .eq("store_id", store.id)
      .order("position")
      .order("name"),
    // Contagens por categoria/subcategoria (loja pequena: uma leitura leve basta).
    supabase.from("products").select("category_id, product_subcategories(subcategory_id)").eq("store_id", store.id),
  ]);

  const perCategory = new Map<string, number>();
  const perSub = new Map<string, number>();
  for (const p of products ?? []) {
    if (p.category_id) perCategory.set(p.category_id, (perCategory.get(p.category_id) ?? 0) + 1);
    for (const ps of p.product_subcategories) perSub.set(ps.subcategory_id, (perSub.get(ps.subcategory_id) ?? 0) + 1);
  }

  const list: AdminCategory[] = (categories ?? []).map((c) => ({
    ...c,
    productCount: perCategory.get(c.id) ?? 0,
    subcategories: (subcategories ?? [])
      .filter((s) => s.category_id === c.id)
      .map((s) => ({ id: s.id, name: s.name, slug: s.slug, position: s.position, active: s.active, productCount: perSub.get(s.id) ?? 0 })),
  }));
  const canManage = can(role, "catalog.manage");

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Categorias</h1>
        <p className="text-sm text-muted-foreground">
          Subcategorias funcionam como filtros: um produto pode ter várias (ex.: Espiral + 10 matérias + Pautado).
        </p>
      </div>

      {canManage && (
        <section className="rounded-xl border bg-background p-4" aria-labelledby="nova-categoria">
          <h2 id="nova-categoria" className="mb-3 font-medium">
            Nova categoria
          </h2>
          <NewCategoryForm />
        </section>
      )}

      {list.length === 0 ? (
        <EmptyState icon={FolderTree} title="Nenhuma categoria ainda" />
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((c) => (
            <CategoryCard key={c.id} category={c} canManage={canManage} />
          ))}
        </ul>
      )}
    </div>
  );
}
