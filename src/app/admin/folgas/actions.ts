"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import type { ActionResult } from "@/lib/actions";
import { requirePermission } from "@/lib/auth/session";
import { escapeHtml, isEmailConfigured, sendEmails } from "@/lib/email";
import { addDays, formatDayMonthDate, formatFullDate, formatWeekday, isIsoDate, isStoreClosed, weekDays, weekStart } from "@/lib/schedule";
import { staffColor, type StaffColorMap } from "@/lib/staff-colors";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { loadStaffColors, loadWeekSchedule } from "./data";

const weekSchema = z.object({
  start: z.string().refine((v) => isIsoDate(v) && weekStart(v) === v, "Semana inválida."),
  // Dia ("AAAA-MM-DD") → pessoas de folga. Dias ausentes = ninguém de folga.
  days: z.record(z.string(), z.array(z.uuid()).max(100)),
});
export type SaveWeekInput = z.input<typeof weekSchema>;

function dayOffError(error: { code?: string }): string {
  switch (error.code) {
    case "23503":
      return "Alguém da escala não faz mais parte da equipe. Recarregue a página.";
    case "42501":
      return "Só o proprietário pode montar a escala.";
    default:
      return "Não foi possível salvar agora. Tente novamente.";
  }
}

/**
 * Confirma a escala da semana: grava exatamente o que veio (inclui e remove só a
 * diferença em relação ao banco). Domingo e dias fora da semana são recusados.
 */
export async function saveWeekScheduleAction(input: SaveWeekInput): Promise<ActionResult> {
  await requirePermission("schedule.manage");
  const parsed = weekSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Dados inválidos." };
  const { start, days } = parsed.data;

  const week = new Set(weekDays(start));
  const wanted = new Set<string>();
  for (const [day, userIds] of Object.entries(days)) {
    if (!week.has(day)) return { ok: false, error: "Dados inválidos." };
    if (userIds.length && isStoreClosed(day)) return { ok: false, error: "A loja fica fechada aos domingos." };
    for (const userId of userIds) wanted.add(`${day}|${userId}`);
  }

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { data: current, error: loadError } = await supabase
    .from("staff_days_off")
    .select("user_id, day")
    .eq("store_id", store.id)
    .gte("day", start)
    .lte("day", addDays(start, 6));
  if (loadError) {
    console.error("staff_days_off load", loadError);
    return { ok: false, error: dayOffError(loadError) };
  }

  const existing = new Set(current.map((r) => `${r.day}|${r.user_id}`));
  const toAdd = [...wanted].filter((key) => !existing.has(key));
  const toRemove = [...existing].filter((key) => !wanted.has(key));

  if (toAdd.length) {
    const { error } = await supabase.from("staff_days_off").upsert(
      toAdd.map((key) => {
        const [day, user_id] = key.split("|");
        return { store_id: store.id, day, user_id };
      }),
      { onConflict: "store_id,day,user_id", ignoreDuplicates: true },
    );
    if (error) {
      if (!["23503", "42501"].includes(error.code)) console.error("staff_days_off insert", error);
      return { ok: false, error: dayOffError(error) };
    }
  }

  // Uma remoção por dia (no máximo 7).
  const removeByDay = new Map<string, string[]>();
  for (const key of toRemove) {
    const [day, userId] = key.split("|");
    removeByDay.set(day, [...(removeByDay.get(day) ?? []), userId]);
  }
  for (const [day, userIds] of removeByDay) {
    const { error } = await supabase
      .from("staff_days_off")
      .delete()
      .eq("store_id", store.id)
      .eq("day", day)
      .in("user_id", userIds);
    if (error) {
      console.error("staff_days_off delete", error);
      return { ok: false, error: dayOffError(error) };
    }
  }

  revalidatePath("/admin/folgas");
  const changes = toAdd.length + toRemove.length;
  return { ok: true, message: changes ? "Escala confirmada." : "Nada mudou na escala." };
}

/** Envia a escala da semana para o e-mail de cada pessoa ativa da equipe (exceto o acesso técnico). */
export async function sendScheduleEmailAction(start: string): Promise<ActionResult<{ sent: number }>> {
  await requirePermission("schedule.manage");
  if (!isIsoDate(start) || weekStart(start) !== start) return { ok: false, error: "Semana inválida." };
  if (!isEmailConfigured()) {
    return { ok: false, error: "O envio de e-mails ainda não foi configurado (RESEND_API_KEY e EMAIL_FROM)." };
  }

  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const [{ data: team, error: teamError }, schedule, colors] = await Promise.all([
    supabase.rpc("staff_team", { p_store_id: store.id }),
    loadWeekSchedule(start),
    loadStaffColors(),
  ]);
  if (teamError || schedule.error) {
    if (teamError) console.error("staff_team", teamError);
    return { ok: false, error: "Não foi possível carregar a escala agora. Tente novamente." };
  }

  const recipients = (team ?? []).filter((m) => m.active && m.role !== "developer" && m.email);
  if (recipients.length === 0) return { ok: false, error: "Ninguém da equipe tem e-mail para receber a escala." };

  const period = `${formatDayMonthDate(start)} a ${formatFullDate(addDays(start, 6))}`;
  const subject = `Escala de folgas — ${period}`;
  const rows = schedule.days.map((d) => ({
    label: `${capitalize(formatWeekday(d.day))}, ${formatDayMonthDate(d.day)}`,
    closed: d.closed,
    people: d.people,
  }));

  const ok = await sendEmails(
    recipients.map((m) => {
      const firstName = m.full_name.trim().split(/\s+/)[0] ?? "";
      return {
        to: m.email,
        subject,
        html: scheduleHtml({ greeting: firstName, period, rows, colors, storeName: siteConfig.name, userId: m.user_id }),
        text: scheduleText({ greeting: firstName, period, rows, storeName: siteConfig.name }),
      };
    }),
  );
  if (!ok) return { ok: false, error: "O serviço de e-mail recusou o envio. Tente novamente em instantes." };

  return {
    ok: true,
    data: { sent: recipients.length },
    message: `Escala enviada para ${recipients.length} ${recipients.length === 1 ? "pessoa" : "pessoas"}.`,
  };
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type EmailRows = { label: string; closed: boolean; people: { userId: string; name: string }[] }[];

function scheduleText({ greeting, period, rows, storeName }: { greeting: string; period: string; rows: EmailRows; storeName: string }) {
  const lines = rows.map(
    (r) => `${r.label}: ${r.closed ? "loja fechada" : r.people.length ? r.people.map((p) => p.name).join(", ") : "ninguém de folga"}`,
  );
  return [`Olá${greeting ? `, ${greeting}` : ""}!`, "", `Esta é a escala de folgas de ${period}:`, "", ...lines, "", `— ${storeName}`].join("\n");
}

function scheduleHtml({
  greeting,
  period,
  rows,
  colors,
  storeName,
  userId,
}: {
  greeting: string;
  period: string;
  rows: EmailRows;
  colors: StaffColorMap;
  storeName: string;
  userId: string;
}) {
  const body = rows
    .map((r) => {
      const names = r.closed
        ? `<em style="color:#888">Loja fechada</em>`
        : r.people.length
          ? r.people
              .map((p) => {
                const { bg, text } = staffColor(colors, p.userId);
                const label = p.userId === userId ? `${escapeHtml(p.name)} (você)` : escapeHtml(p.name);
                const outline = p.userId === userId ? ";box-shadow:0 0 0 2px #888" : "";
                return `<span style="display:inline-block;margin:2px 4px 2px 0;padding:2px 10px;border-radius:999px;background:${bg};color:${text};font-weight:bold${outline}">${label}</span>`;
              })
              .join(" ")
          : `<span style="color:#888">ninguém de folga</span>`;
      return `<tr><td style="padding:8px 12px;border-bottom:1px solid #eee;white-space:nowrap">${escapeHtml(r.label)}</td><td style="padding:8px 12px;border-bottom:1px solid #eee">${names}</td></tr>`;
    })
    .join("");
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#222;background:#fafafa">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #eee;border-radius:12px;padding:24px">
<p style="margin:0 0 8px">Olá${greeting ? `, ${escapeHtml(greeting)}` : ""}!</p>
<p style="margin:0 0 16px">Esta é a escala de folgas de <strong>${escapeHtml(period)}</strong>:</p>
<table style="width:100%;border-collapse:collapse;font-size:14px">
<thead><tr><th style="text-align:left;padding:8px 12px;border-bottom:2px solid #ddd">Dia</th><th style="text-align:left;padding:8px 12px;border-bottom:2px solid #ddd">De folga</th></tr></thead>
<tbody>${body}</tbody></table>
<p style="margin:16px 0 0;color:#888;font-size:12px">${escapeHtml(storeName)}</p>
</div></body></html>`;
}
