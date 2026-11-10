"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { requirePermission } from "@/lib/auth/session";
import { CATALOG_TAG } from "@/lib/catalog/queries";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.uuid();
const noteSchema = z.string().trim().max(300).optional();
const advanceSchema = z.enum(["preparing", "ready_for_pickup", "out_for_delivery", "completed"]);

type DbError = { message: string; details?: string | null; hint?: string | null } | null;

function orderActionError(error: NonNullable<DbError>): string {
  switch (error.message) {
    case "forbidden":
      return "Você não tem permissão para alterar pedidos.";
    case "order_not_found":
      return "Pedido não encontrado.";
    case "invalid_transition":
      return "Esta mudança de status não é permitida para o pedido no estado atual. Atualize a página.";
    case "out_of_stock": {
      const n = error.hint ?? "0";
      return `Estoque insuficiente de “${error.details ?? "um produto"}” (disponível: ${n}). Ajuste o estoque ou cancele o pedido.`;
    }
    default:
      return "Não foi possível atualizar o pedido. Tente novamente.";
  }
}

function done(error: DbError, opts?: { stockChanged?: boolean }): ActionResult {
  if (error) {
    if (!["P0001", "42501"].includes((error as { code?: string }).code ?? "")) console.error("admin order action", error);
    return { ok: false, error: orderActionError(error) };
  }
  // Confirmar/cancelar mexem no estoque: a vitrine (cache "catalog") precisa refletir.
  if (opts?.stockChanged) revalidateTag(CATALOG_TAG, "max");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function confirmOrderAction(orderId: string): Promise<ActionResult> {
  await requirePermission("orders.update_status");
  if (!idSchema.safeParse(orderId).success) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_order", { p_order_id: orderId });
  return done(error, { stockChanged: true });
}

export async function cancelOrderAction(orderId: string, note?: string): Promise<ActionResult> {
  await requirePermission("orders.update_status");
  const parsedNote = noteSchema.safeParse(note);
  if (!idSchema.safeParse(orderId).success || !parsedNote.success) return { ok: false, error: "Dados inválidos." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_order", { p_order_id: orderId, p_note: parsedNote.data || undefined });
  return done(error, { stockChanged: true });
}

export async function advanceOrderAction(orderId: string, status: string): Promise<ActionResult> {
  await requirePermission("orders.update_status");
  const parsed = advanceSchema.safeParse(status);
  if (!idSchema.safeParse(orderId).success || !parsed.success) return { ok: false, error: "Dados inválidos." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("advance_order", { p_order_id: orderId, p_status: parsed.data });
  return done(error);
}

export async function addOrderNoteAction(orderId: string, body: string): Promise<ActionResult> {
  const { user } = await requirePermission("orders.update_status");
  const parsed = z.string().trim().min(1, "Escreva a observação.").max(1000).safeParse(body);
  if (!idSchema.safeParse(orderId).success) return { ok: false, error: "Pedido inválido." };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Observação inválida." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("order_internal_notes")
    .insert({ order_id: orderId, author_id: user.id, body: parsed.data });
  if (error) return { ok: false, error: "Não foi possível salvar a observação." };
  revalidatePath("/admin/pedidos", "layout");
  return { ok: true };
}
