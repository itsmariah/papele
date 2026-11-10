"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { requirePermission } from "@/lib/auth/session";
import { STORE_ROLES } from "@/lib/auth/roles";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

const memberSchema = z.object({
  email: z.email("Informe um e-mail válido.").trim().max(254),
  role: z.enum(STORE_ROLES),
  active: z.boolean(),
});
export type MemberInput = z.input<typeof memberSchema>;

function teamError(error: { message: string }): string {
  switch (error.message) {
    case "forbidden":
      return "Só o proprietário pode gerenciar a equipe.";
    case "user_not_found":
      return "Não há conta com este e-mail. Peça para a pessoa se cadastrar na loja primeiro.";
    case "cannot_edit_self":
      return "Você não pode alterar o próprio acesso. Peça para outro proprietário.";
    case "last_owner":
      return "A loja precisa de pelo menos um proprietário ativo.";
    case "member_not_found":
      return "Esta pessoa não faz mais parte da equipe.";
    default:
      return "Não foi possível salvar agora. Tente novamente.";
  }
}

export async function saveMemberAction(input: MemberInput): Promise<ActionResult> {
  await requirePermission("team.manage");
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { error } = await supabase.rpc("save_store_member", {
    p_store_id: store.id,
    p_email: parsed.data.email,
    p_role: parsed.data.role,
    p_active: parsed.data.active,
  });
  if (error) {
    if (!["P0001", "42501"].includes(error.code)) console.error("save_store_member", error);
    return { ok: false, error: teamError(error) };
  }
  revalidatePath("/admin/equipe");
  return { ok: true, message: "Equipe atualizada." };
}

export async function removeMemberAction(userId: string): Promise<ActionResult> {
  await requirePermission("team.manage");
  if (!z.uuid().safeParse(userId).success) return { ok: false, error: "Pessoa inválida." };
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { error } = await supabase.rpc("remove_store_member", { p_store_id: store.id, p_user_id: userId });
  if (error) {
    if (!["P0001", "42501"].includes(error.code)) console.error("remove_store_member", error);
    return { ok: false, error: teamError(error) };
  }
  revalidatePath("/admin/equipe");
  return { ok: true };
}
