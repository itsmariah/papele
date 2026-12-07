import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { isEmailConfigured } from "@/lib/email";
import { addDays, formatDayMonthDate, formatFullDate, formatMonth, isIsoDate, monthBounds, todayInStore, weekStart } from "@/lib/schedule";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { loadDaysOffBetween, loadStaffColors, loadUpcomingWeeks, loadWeekSchedule } from "./data";
import { ScheduleTable, type ScheduleMember } from "./schedule-table";

export const metadata: Metadata = { title: "Folgas" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function DaysOffPage({ searchParams }: Props) {
  const { user, role } = await requirePermission("schedule.view");
  const canManage = can(role, "schedule.manage");

  const today = todayInStore();
  const thisWeek = weekStart(today);
  const param = (await searchParams).semana;
  const start = isIsoDate(param) ? weekStart(param) : thisWeek;

  // Mês da semana = mês da quinta-feira (onde cai a maior parte dos dias).
  const [monthFirst, monthLast] = monthBounds(addDays(start, 3));
  const [schedule, members, colors, previousWeek, monthDaysOff, upcomingWeeks] = await Promise.all([
    loadWeekSchedule(start),
    canManage ? loadMembers() : [],
    loadStaffColors(),
    canManage ? loadDaysOffBetween(addDays(start, -7), addDays(start, -1)) : [],
    canManage ? loadDaysOffBetween(monthFirst, monthLast) : [],
    canManage ? loadUpcomingWeeks(start) : [],
  ]);

  const weekHref = (day: string) => (day === thisWeek ? "/admin/folgas" : `/admin/folgas?semana=${day}`);

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Escala de folgas</h1>
          <p className="text-sm text-muted-foreground">
            {canManage ? "Monte a semana, confirme e envie a escala para a equipe por e-mail." : "Quem folga em cada dia da semana."}
          </p>
        </div>
      </div>

      <nav className="flex flex-wrap items-center justify-between gap-2" aria-label="Semanas">
        <Link href={weekHref(addDays(start, -7))} className={buttonVariants({ variant: "outline" })}>
          <ChevronLeft /> Semana anterior
        </Link>
        <div className="flex items-center gap-2 text-sm">
          <span className="font-medium">
            {formatDayMonthDate(start)} a {formatFullDate(addDays(start, 6))}
          </span>
          {start !== thisWeek && (
            <Link href="/admin/folgas" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
              Ir para esta semana
            </Link>
          )}
        </div>
        <Link href={weekHref(addDays(start, 7))} className={buttonVariants({ variant: "outline" })}>
          Próxima semana <ChevronRight />
        </Link>
      </nav>

      {schedule.error && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar a escala agora. Tente recarregar a página.
        </p>
      )}

      <ScheduleTable
        key={start}
        weekStart={start}
        previousWeek={previousWeek}
        upcomingWeeks={upcomingWeeks}
        month={{ label: formatMonth(monthFirst), first: monthFirst, last: monthLast, daysOff: monthDaysOff }}
        emailConfigured={isEmailConfigured()}
        days={schedule.days}
        today={today}
        members={members}
        colors={colors}
        canManage={canManage}
        myId={user.id}
      />

      {canManage && members.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Ninguém ativo na equipe ainda. Adicione pessoas em <Link href="/admin/equipe" className="underline">Equipe</Link>.
        </p>
      )}
    </div>
  );
}

/** Pessoas que podem entrar na escala: equipe ativa, sem o acesso técnico (desenvolvimento). */
async function loadMembers(): Promise<ScheduleMember[]> {
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { data, error } = await supabase.rpc("staff_team", { p_store_id: store.id });
  if (error) console.error("staff_team", error);
  return (data ?? [])
    .filter((m) => m.active && m.role !== "developer")
    .map((m) => ({ userId: m.user_id, name: m.full_name || m.email }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
