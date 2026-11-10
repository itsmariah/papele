"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { invalid, type ActionResult } from "@/lib/actions";
import { requirePermission } from "@/lib/auth/session";
import { CATALOG_TAG } from "@/lib/catalog/queries";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import {
  categorySchema,
  slugify,
  subcategorySchema,
  type CategoryInput,
  type SubcategoryInput,
} from "@/lib/validation/catalog";

const idSchema = z.uuid();
const GENERIC = { ok: false, error: "Não foi possível salvar agora. Tente novamente." } as const;
const duplicate = (what: string): ActionResult => ({
  ok: false,
  error: "Confira os campos destacados.",
  fieldErrors: { slug: [`Já existe ${what} com este endereço.`] },
});

function refresh() {
  updateTag(CATALOG_TAG);
  revalidatePath("/admin", "layout");
}

export async function saveCategoryAction(input: CategoryInput, id?: string): Promise<ActionResult> {
  await requirePermission("catalog.manage");
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (id && !idSchema.safeParse(id).success) return GENERIC;
  const slug = parsed.data.slug || slugify(parsed.data.name);
  if (!slug) return { ok: false, error: "Confira os campos destacados.", fieldErrors: { slug: ["Informe um endereço válido."] } };

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const row = {
    name: parsed.data.name,
    slug,
    description: parsed.data.description || null,
    position: parsed.data.position,
    active: parsed.data.active,
  };
  const { error } = id
    ? await supabase.from("categories").update(row).eq("id", id).eq("store_id", store.id)
    : await supabase.from("categories").insert({ ...row, store_id: store.id });
  if (error) return error.code === "23505" ? duplicate("uma categoria") : GENERIC;

  refresh();
  return { ok: true, message: id ? "Categoria salva." : "Categoria criada." };
}

/** Só remove categoria vazia; com produtos, o caminho é desativar (a loja deixa de mostrar). */
export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  await requirePermission("catalog.manage");
  if (!idSchema.safeParse(id).success) return GENERIC;
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { count } = await supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id);
  if (count) {
    return {
      ok: false,
      error: `Esta categoria tem ${count === 1 ? "1 produto" : `${count} produtos`}. Mova-os para outra categoria ou desative a categoria.`,
    };
  }
  const { error } = await supabase.from("categories").delete().eq("id", id).eq("store_id", store.id);
  if (error) return { ok: false, error: "Não foi possível remover a categoria." };
  refresh();
  return { ok: true };
}

export async function saveSubcategoryAction(categoryId: string, input: SubcategoryInput, id?: string): Promise<ActionResult> {
  await requirePermission("catalog.manage");
  const parsed = subcategorySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!idSchema.safeParse(categoryId).success || (id && !idSchema.safeParse(id).success)) return GENERIC;
  const slug = parsed.data.slug || slugify(parsed.data.name);
  if (!slug) return { ok: false, error: "Confira os campos destacados.", fieldErrors: { slug: ["Informe um endereço válido."] } };

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const row = { name: parsed.data.name, slug, position: parsed.data.position, active: parsed.data.active };
  const { error } = id
    ? await supabase.from("subcategories").update(row).eq("id", id).eq("category_id", categoryId)
    : await supabase.from("subcategories").insert({ ...row, category_id: categoryId, store_id: store.id });
  if (error) return error.code === "23505" ? duplicate("uma subcategoria nesta categoria") : GENERIC;

  refresh();
  return { ok: true, message: id ? "Subcategoria salva." : "Subcategoria criada." };
}

/** Remover desvincula a subcategoria dos produtos (eles continuam na categoria). */
export async function deleteSubcategoryAction(id: string): Promise<ActionResult> {
  await requirePermission("catalog.manage");
  if (!idSchema.safeParse(id).success) return GENERIC;
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { error } = await supabase.from("subcategories").delete().eq("id", id).eq("store_id", store.id);
  if (error) return { ok: false, error: "Não foi possível remover a subcategoria." };
  refresh();
  return { ok: true };
}
