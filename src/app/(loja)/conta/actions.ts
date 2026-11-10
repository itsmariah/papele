"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { invalid, type ActionResult } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";
import { addressSchema, type AddressInput } from "@/lib/validation/address";
import { profileSchema, type ProfileInput } from "@/lib/validation/auth";

const idSchema = z.uuid();
const NOT_LOGGED = { ok: false, error: "Sua sessão expirou. Entre novamente." } as const;
const GENERIC = { ok: false, error: "Não foi possível salvar agora. Tente novamente." } as const;

/** Cliente Supabase + usuário autenticado. O RLS garante que só os dados dele são tocados. */
async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

export async function updateProfileAction(input: ProfileInput): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { supabase, user } = await session();
  if (!user) return NOT_LOGGED;

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName, phone: parsed.data.phone })
    .eq("id", user.id);
  if (error) return GENERIC;

  revalidatePath("/conta");
  return { ok: true, message: "Dados atualizados." };
}

export async function saveAddressAction(input: AddressInput, id?: string): Promise<ActionResult> {
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { supabase, user } = await session();
  if (!user) return NOT_LOGGED;

  if (id) {
    if (!idSchema.safeParse(id).success) return GENERIC;
    const { error } = await supabase
      .from("customer_addresses")
      .update(parsed.data)
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return GENERIC;
  } else {
    const { count } = await supabase
      .from("customer_addresses")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    const { error } = await supabase
      .from("customer_addresses")
      .insert({ ...parsed.data, user_id: user.id, is_default: !count });
    if (error) return GENERIC;
  }

  revalidatePath("/conta/enderecos");
  return { ok: true, message: "Endereço salvo." };
}

export async function deleteAddressAction(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return GENERIC;
  const { supabase, user } = await session();
  if (!user) return NOT_LOGGED;

  const { data: removed, error } = await supabase
    .from("customer_addresses")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("is_default")
    .maybeSingle();
  if (error) return GENERIC;

  // Se o padrão foi removido, promove o endereço mais recente.
  if (removed?.is_default) {
    const { data: nextDefault } = await supabase
      .from("customer_addresses")
      .select("id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (nextDefault) await supabase.rpc("set_default_address", { p_address_id: nextDefault.id });
  }

  revalidatePath("/conta/enderecos");
  return { ok: true, message: "Endereço removido." };
}

export async function setDefaultAddressAction(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return GENERIC;
  const { supabase, user } = await session();
  if (!user) return NOT_LOGGED;

  const { error } = await supabase.rpc("set_default_address", { p_address_id: id });
  if (error) return GENERIC;

  revalidatePath("/conta/enderecos");
  return { ok: true };
}

export async function removeFavoriteAction(productId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(productId).success) return GENERIC;
  const { supabase, user } = await session();
  if (!user) return NOT_LOGGED;

  const { error } = await supabase
    .from("favorites")
    .delete()
    .eq("user_id", user.id)
    .eq("product_id", productId);
  if (error) return GENERIC;

  revalidatePath("/conta/favoritos");
  return { ok: true };
}
