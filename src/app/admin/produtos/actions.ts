"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { invalid, type ActionResult } from "@/lib/actions";
import { requirePermission } from "@/lib/auth/session";
import { CATALOG_TAG } from "@/lib/catalog/queries";
import { saleEndFromDate, saleStartFromDate } from "@/lib/catalog/pricing";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { parseBrlToCents, productSchema, slugify, type ProductInput } from "@/lib/validation/catalog";

const idSchema = z.uuid();
const GENERIC = { ok: false, error: "Não foi possível salvar agora. Tente novamente." } as const;

/** A vitrine (cache "catalog") passa a mostrar a mudança já na próxima visita. */
function refreshCatalog() {
  updateTag(CATALOG_TAG);
  revalidatePath("/admin/produtos", "layout");
}

export async function saveProductAction(input: ProductInput, id?: string): Promise<ActionResult<{ id: string }>> {
  await requirePermission("catalog.manage");
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (id && !idSchema.safeParse(id).success) return GENERIC;
  const data = parsed.data;

  const slug = data.slug || slugify(data.name);
  if (!slug) return { ok: false, error: "Confira os campos destacados.", fieldErrors: { slug: ["Informe um endereço válido."] } };

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);

  // Categoria e subcategorias precisam ser desta loja (e as subcategorias, da categoria escolhida).
  let subcategoryIds: string[] = [];
  if (data.categoryId) {
    const { data: category } = await supabase
      .from("categories")
      .select("id")
      .eq("id", data.categoryId)
      .eq("store_id", store.id)
      .maybeSingle();
    if (!category) return { ok: false, error: "Confira os campos destacados.", fieldErrors: { categoryId: ["Categoria inválida."] } };
    if (data.subcategoryIds.length) {
      const { data: subs } = await supabase
        .from("subcategories")
        .select("id")
        .eq("category_id", category.id)
        .in("id", data.subcategoryIds);
      subcategoryIds = (subs ?? []).map((s) => s.id);
    }
  }

  const row = {
    name: data.name,
    slug,
    sku: data.sku || null,
    description: data.description,
    category_id: data.categoryId || null,
    price_cents: parseBrlToCents(data.price)!,
    // Sem preço promocional, a promoção (e as datas) é apagada.
    sale_price_cents: data.salePrice ? parseBrlToCents(data.salePrice) : null,
    sale_starts_at: data.salePrice && data.saleStart ? saleStartFromDate(data.saleStart) : null,
    sale_ends_at: data.salePrice && data.saleEnd ? saleEndFromDate(data.saleEnd) : null,
    status: data.status,
    featured: data.featured,
    low_stock_threshold: data.lowStockThreshold,
  };

  // Estoque inicial só no cadastro; depois, apenas por ajuste (com histórico).
  const result = id
    ? await supabase.from("products").update(row).eq("id", id).eq("store_id", store.id).select("id").maybeSingle()
    : await supabase
        .from("products")
        .insert({ ...row, store_id: store.id, stock_quantity: data.initialStock })
        .select("id")
        .single();

  if (result.error) {
    if (result.error.code === "23505") {
      const field = result.error.message.includes("sku") ? "sku" : "slug";
      const message = field === "sku" ? "Já existe um produto com este código." : "Já existe um produto com este endereço.";
      return { ok: false, error: "Confira os campos destacados.", fieldErrors: { [field]: [message] } };
    }
    console.error("saveProduct", result.error);
    return GENERIC;
  }
  if (!result.data) return { ok: false, error: "Produto não encontrado." };

  const { error: subError } = await supabase.rpc("set_product_subcategories", {
    p_product_id: result.data.id,
    p_subcategory_ids: subcategoryIds,
  });
  if (subError) {
    console.error("set_product_subcategories", subError);
    return { ok: false, error: "Produto salvo, mas não foi possível atualizar as subcategorias." };
  }

  refreshCatalog();
  return { ok: true, data: { id: result.data.id }, message: "Produto salvo." };
}

// ---------------------------------------------------------------------------
// Fotos: o navegador envia o arquivo direto ao Storage (política: gerente+,
// pasta {store_id}/...). Aqui só registramos a linha, conferindo a pasta.
// ---------------------------------------------------------------------------

export async function addProductImageAction(productId: string, storagePath: string, alt: string): Promise<ActionResult> {
  await requirePermission("catalog.manage");
  if (!idSchema.safeParse(productId).success) return GENERIC;
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);

  const prefix = `${store.id}/${productId}/`;
  if (!storagePath.startsWith(prefix) || !/^[\w./-]+$/.test(storagePath) || storagePath.includes("..")) {
    return { ok: false, error: "Arquivo inválido." };
  }

  const { data: last } = await supabase
    .from("product_images")
    .select("position")
    .eq("product_id", productId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("product_images").insert({
    store_id: store.id,
    product_id: productId,
    storage_path: storagePath,
    alt_text: alt.trim().slice(0, 200),
    position: (last?.position ?? -1) + 1,
  });
  if (error) {
    console.error("addProductImage", error);
    await supabase.storage.from("product-images").remove([storagePath]);
    return { ok: false, error: "Não foi possível salvar a foto." };
  }
  refreshCatalog();
  return { ok: true };
}

export async function updateProductImageAltAction(imageId: string, alt: string): Promise<ActionResult> {
  await requirePermission("catalog.manage");
  if (!idSchema.safeParse(imageId).success) return GENERIC;
  const supabase = await createClient();
  const { error } = await supabase.from("product_images").update({ alt_text: alt.trim().slice(0, 200) }).eq("id", imageId);
  if (error) return GENERIC;
  refreshCatalog();
  return { ok: true, message: "Descrição salva." };
}

/** Troca a foto de posição com a vizinha (a 1ª é a capa). */
export async function moveProductImageAction(imageId: string, direction: "up" | "down"): Promise<ActionResult> {
  await requirePermission("catalog.manage");
  if (!idSchema.safeParse(imageId).success || !["up", "down"].includes(direction)) return GENERIC;
  const supabase = await createClient();

  const { data: image } = await supabase.from("product_images").select("id, product_id").eq("id", imageId).maybeSingle();
  if (!image) return GENERIC;
  const { data: images } = await supabase
    .from("product_images")
    .select("id")
    .eq("product_id", image.product_id)
    .order("position")
    .order("created_at");
  if (!images) return GENERIC;

  const order = images.map((i) => i.id);
  const index = order.indexOf(imageId);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= order.length) return { ok: true };
  [order[index], order[target]] = [order[target], order[index]];

  // Regrava todas as posições (0..n) — corrige também posições duplicadas antigas.
  const results = await Promise.all(
    order.map((id, position) => supabase.from("product_images").update({ position }).eq("id", id)),
  );
  if (results.some((r) => r.error)) return GENERIC;
  refreshCatalog();
  return { ok: true };
}

export async function deleteProductImageAction(imageId: string): Promise<ActionResult> {
  await requirePermission("catalog.manage");
  if (!idSchema.safeParse(imageId).success) return GENERIC;
  const supabase = await createClient();
  const { data: removed, error } = await supabase
    .from("product_images")
    .delete()
    .eq("id", imageId)
    .select("storage_path")
    .maybeSingle();
  if (error || !removed) return { ok: false, error: "Não foi possível remover a foto." };
  // Se falhar, sobra só um arquivo órfão no bucket (não aparece na loja).
  await supabase.storage.from("product-images").remove([removed.storage_path]);
  refreshCatalog();
  return { ok: true };
}
