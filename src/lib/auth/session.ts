import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStore } from "@/lib/store";
import { can, type Permission } from "./permissions";
import { hasAtLeast, type StoreRole } from "./roles";

/** Usuário autenticado (validado no servidor do Supabase) ou `null`. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
});

/** Exige login; redireciona para /login caso contrário. */
export async function requireUser(next = "/") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Papel do usuário logado na loja atual, ou `null` se não for da equipe. */
export const getStaffRole = cache(async (): Promise<StoreRole | null> => {
  const user = await getUser();
  if (!user) return null;
  const store = await getCurrentStore();
  const supabase = await createClient();
  const { data } = await supabase
    .from("store_members")
    .select("role")
    .eq("store_id", store.id)
    .eq("user_id", user.id)
    .eq("active", true)
    .maybeSingle();
  return data?.role ?? null;
});

/**
 * Exige um papel mínimo da equipe. Use no início de toda página/ação administrativa.
 * O RLS no banco continua sendo a última linha de defesa.
 */
export async function requireStaff(minimum: StoreRole = "operator") {
  const user = await requireUser("/admin");
  const role = await getStaffRole();
  if (!role || !hasAtLeast(role, minimum)) redirect("/");
  return { user, role };
}

/** Exige uma permissão específica do painel (ver src/lib/auth/permissions.ts). */
export async function requirePermission(permission: Permission) {
  const user = await requireUser("/admin");
  const role = await getStaffRole();
  if (!can(role, permission)) redirect("/admin");
  return { user, role: role! };
}
