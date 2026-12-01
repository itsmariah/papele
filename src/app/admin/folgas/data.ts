import "server-only";
import { getCurrentStore } from "@/lib/store";
import { addDays, isStoreClosed, weekDays } from "@/lib/schedule";
import { staffColorMap, type StaffColorMap } from "@/lib/staff-colors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ScheduleDay = { day: string; closed: boolean; people: { userId: string; name: string }[] };

/** Folgas da semana que começa em `start` (segunda), com os nomes. Respeita o RLS de quem chama. */
export async function loadWeekSchedule(start: string): Promise<{ days: ScheduleDay[]; error: boolean }> {
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { data, error } = await supabase
    .from("staff_days_off")
    .select("user_id, day")
    .eq("store_id", store.id)
    .gte("day", start)
    .lte("day", addDays(start, 6));
  if (error) console.error("staff_days_off", error);
  const rows = data ?? [];

  const ids = [...new Set(rows.map((r) => r.user_id))];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: profiles } = await supabase.from("profiles").select("id, full_name").in("id", ids);
    for (const p of profiles ?? []) names.set(p.id, p.full_name);
  }

  const days = weekDays(start).map((day) => {
    // Loja fechada: folga não se aplica (e o servidor não deixa marcar).
    const closed = isStoreClosed(day);
    return {
      day,
      closed,
      people: closed
        ? []
        : rows
            .filter((r) => r.day === day)
            .map((r) => ({ userId: r.user_id, name: names.get(r.user_id) || "Sem nome" }))
            .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    };
  });
  return { days, error: Boolean(error) };
}

/**
 * Cor de cada pessoa da equipe. Usa a chave secreta porque o RLS só deixa o
 * proprietário ver a equipe inteira — chame SÓ depois de `requirePermission`.
 * Lê apenas id e data de entrada (nada pessoal).
 */
export async function loadStaffColors(): Promise<StaffColorMap> {
  const store = await getCurrentStore();
  const { data, error } = await createAdminClient()
    .from("store_members")
    .select("user_id, created_at")
    .eq("store_id", store.id);
  if (error) console.error("store_members colors", error);
  return staffColorMap((data ?? []).map((m) => ({ userId: m.user_id, createdAt: m.created_at })));
}

/** Folgas (id + dia) entre duas datas, inclusive. Respeita o RLS de quem chama. */
export async function loadDaysOffBetween(from: string, to: string): Promise<{ userId: string; day: string }[]> {
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { data, error } = await supabase
    .from("staff_days_off")
    .select("user_id, day")
    .eq("store_id", store.id)
    .gte("day", from)
    .lte("day", to);
  if (error) console.error("staff_days_off range", error);
  return (data ?? []).filter((r) => !isStoreClosed(r.day)).map((r) => ({ userId: r.user_id, day: r.day }));
}
