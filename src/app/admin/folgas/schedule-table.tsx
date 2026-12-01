"use client";

import { useId, useState, useTransition } from "react";
import { Mail, Store, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDayMonthDate, formatWeekday } from "@/lib/schedule";
import { staffColor, type StaffColorMap } from "@/lib/staff-colors";
import { cn } from "@/lib/utils";
import { addDayOffAction, removeDayOffAction, sendScheduleEmailAction } from "./actions";
import type { ScheduleDay } from "./data";

export type ScheduleMember = { userId: string; name: string };

const selectClass =
  "h-8 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60";

export function ScheduleTable({
  days,
  today,
  members,
  colors,
  canManage,
  myId,
}: {
  days: ScheduleDay[];
  today: string;
  members: ScheduleMember[];
  colors: StaffColorMap;
  canManage: boolean;
  myId: string;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-background">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-muted-foreground">
          <tr>
            <th scope="col" className="w-44 px-4 py-3 font-medium">
              Dia
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              De folga
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {days.map((d) => (
            <DayRow
              key={d.day}
              day={d}
              isToday={d.day === today}
              members={members}
              colors={colors}
              canManage={canManage}
              myId={myId}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DayRow({
  day,
  isToday,
  members,
  colors,
  canManage,
  myId,
}: {
  day: ScheduleDay;
  isToday: boolean;
  members: ScheduleMember[];
  colors: StaffColorMap;
  canManage: boolean;
  myId: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const selectId = useId();
  const label = `${formatWeekday(day.day)}, ${formatDayMonthDate(day.day)}`;
  const available = members.filter((m) => !day.people.some((p) => p.userId === m.userId));

  const run = (action: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const result = await action();
      if (!result.ok) setError(result.error ?? "Não foi possível salvar.");
    });

  return (
    <tr
      className={cn(isToday && "bg-primary/5", day.closed && "bg-muted/40 text-muted-foreground")}
      aria-current={isToday ? "date" : undefined}
    >
      <th scope="row" className="px-4 py-3 text-left align-top font-medium">
        <span className="capitalize">{formatWeekday(day.day)}</span>
        <span className="block text-xs font-normal text-muted-foreground">
          {formatDayMonthDate(day.day)}
          {isToday && " · hoje"}
        </span>
      </th>
      <td className="px-4 py-3 align-top">
        {day.closed ? (
          <span className="inline-flex items-center gap-1.5 text-sm italic">
            <Store className="size-4" aria-hidden /> Loja fechada
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {day.people.length === 0 && !canManage && <span className="text-muted-foreground">Ninguém de folga</span>}
            {day.people.map((p) => (
              <span
                key={p.userId}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border py-0.5 pl-3 text-sm font-medium",
                  staffColor(colors, p.userId).className,
                  canManage ? "pr-1" : "pr-3",
                  p.userId === myId && "ring-2 ring-primary/40",
                )}
              >
                {p.name}
                {p.userId === myId && <span className="text-xs font-normal opacity-75">(você)</span>}
                {canManage && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className="rounded-full text-current hover:bg-black/10 dark:hover:bg-white/10"
                    disabled={pending}
                    aria-label={`Tirar a folga de ${p.name} em ${label}`}
                    onClick={() => run(() => removeDayOffAction({ userId: p.userId, day: day.day }))}
                  >
                    <X />
                  </Button>
                )}
              </span>
            ))}

            {canManage && available.length > 0 && (
              <>
                <label htmlFor={selectId} className="sr-only">
                  Adicionar folga em {label}
                </label>
                <select
                  id={selectId}
                  value=""
                  disabled={pending}
                  className={cn(selectClass, "text-muted-foreground")}
                  onChange={(e) => {
                    const userId = e.target.value;
                    if (userId) run(() => addDayOffAction({ userId, day: day.day }));
                  }}
                >
                  <option value="">+ Adicionar folga</option>
                  {available.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="mt-1 text-sm text-destructive">
            {error}
          </p>
        )}
      </td>
    </tr>
  );
}

export function SendScheduleButton({ weekStart, emailConfigured }: { weekStart: string; emailConfigured: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const send = () => {
    if (!confirm("Enviar a escala desta semana por e-mail para toda a equipe?")) return;
    startTransition(async () => {
      setError(null);
      setMessage(null);
      const result = await sendScheduleEmailAction(weekStart);
      if (result.ok) setMessage(result.message ?? "Escala enviada.");
      else setError(result.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Button onClick={send} disabled={pending || !emailConfigured}>
        <Mail /> {pending ? "Enviando…" : "Enviar por e-mail"}
      </Button>
      {!emailConfigured && <p className="text-xs text-muted-foreground">Envio de e-mail ainda não configurado.</p>}
      {message && (
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
