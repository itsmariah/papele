import "server-only";
import { getCurrentStore } from "@/lib/store";
import { addDays, weekDays } from "@/lib/schedule";
import { createClient } from "@/lib/supabase/server";

export type ScheduleDay = { day: string; people: { userId: string; name: string }[] };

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

  const days = weekDays(start).map((day) => ({
    day,
    people: rows
      .filter((r) => r.day === day)
      .map((r) => ({ userId: r.user_id, name: names.get(r.user_id) || "Sem nome" }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
  }));
  return { days, error: Boolean(error) };
}
