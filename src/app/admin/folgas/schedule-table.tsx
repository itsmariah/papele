"use client";

import { useEffect, useId, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Copy, Eraser, Mail, Store, X } from "lucide-react";
import { useConfirm } from "@/components/feedback/confirm-dialog";
import { notify } from "@/components/feedback/toaster";
import { Button } from "@/components/ui/button";
import { addDays, formatDayMonthDate, formatWeekday, isStoreClosed } from "@/lib/schedule";
import { staffColor, type StaffColorMap } from "@/lib/staff-colors";
import { cn } from "@/lib/utils";
import { saveWeekScheduleAction, sendScheduleEmailAction } from "./actions";
import type { ScheduleDay } from "./data";

export type ScheduleMember = { userId: string; name: string };

/** Dia → pessoas de folga (ids). */
type Draft = Record<string, string[]>;

const selectClass =
  "h-8 rounded-lg border border-input bg-background px-2 text-sm text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60";

const UNSAVED_WARNING = "As alterações na escala ainda não foram confirmadas e serão perdidas.";

type Props = {
  weekStart: string;
  days: ScheduleDay[];
  today: string;
  members: ScheduleMember[];
  colors: StaffColorMap;
  canManage: boolean;
  myId: string;
  emailConfigured: boolean;
  /** Folgas salvas da semana anterior (para "Copiar semana anterior"). */
  previousWeek: { userId: string; day: string }[];
  /** Folgas salvas no mês da semana (para a contagem por pessoa). */
  month: { label: string; first: string; last: string; daysOff: { userId: string; day: string }[] };
};

/** Avisa quando mais de 1/3 da equipe folga no mesmo dia (e pelo menos 2 pessoas). */
const isCrowded = (off: number, team: number) => off >= 2 && off > team / 3;

export function ScheduleTable(props: Props) {
  return props.canManage ? <ScheduleEditor {...props} /> : <ScheduleView {...props} />;
}

/** Equipe: só consulta a escala salva. */
function ScheduleView({ days, today, colors, myId }: Props) {
  return (
    <TableShell>
      {days.map((d) => (
        <DayRow key={d.day} day={d.day} closed={d.closed} isToday={d.day === today}>
          {d.people.length === 0 ? (
            <span className="text-muted-foreground">Ninguém de folga</span>
          ) : (
            d.people.map((p) => <PersonChip key={p.userId} {...p} colors={colors} isMe={p.userId === myId} />)
          )}
        </DayRow>
      ))}
    </TableShell>
  );
}

/**
 * Proprietário: monta a semana em rascunho (só na tela). "Confirmar" grava tudo
 * de uma vez; "Limpar" esvazia a semana no rascunho.
 */
function ScheduleEditor({ weekStart, days, today, members, colors, myId, emailConfigured, previousWeek, month }: Props) {
  const saved = useMemo<Draft>(() => Object.fromEntries(days.map((d) => [d.day, d.people.map((p) => p.userId)])), [days]);
  const [draft, setDraft] = useState<Draft>(saved);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Nomes de quem está na equipe e de quem já estava na escala salva.
  const names = useMemo(() => {
    const map = new Map(days.flatMap((d) => d.people.map((p) => [p.userId, p.name] as const)));
    for (const m of members) map.set(m.userId, m.name);
    return map;
  }, [days, members]);

  const changes = countChanges(saved, draft);
  const dirty = changes > 0;
  const isEmpty = Object.values(draft).every((ids) => ids.length === 0);
  useUnsavedChangesGuard(dirty);

  const update = (day: string, ids: string[]) => {
    setError(null);
    setDraft((prev) => ({ ...prev, [day]: ids }));
  };

  const clear = () => {
    setError(null);
    const before = draft;
    setDraft(Object.fromEntries(days.map((d) => [d.day, []])));
    notify("Semana limpa.", { description: "Confirme para salvar.", undo: () => setDraft(before) });
  };

  // Mesmas folgas da semana anterior, dia a dia (só quem ainda está na equipe).
  const copyPrevious = () => {
    setError(null);
    const before = draft;
    const active = new Set(members.map((m) => m.userId));
    const next: Draft = Object.fromEntries(days.map((d) => [d.day, []]));
    for (const r of previousWeek) {
      const day = addDays(r.day, 7);
      if (day in next && !isStoreClosed(day) && active.has(r.userId)) next[day].push(r.userId);
    }
    setDraft(next);
    notify("Semana anterior copiada.", { description: "Ajuste o que precisar e confirme.", undo: () => setDraft(before) });
  };

  const save = () =>
    startTransition(async () => {
      setError(null);
      const result = await saveWeekScheduleAction({ start: weekStart, days: draft });
      if (result.ok) notify(result.message ?? "Escala confirmada.");
      else setError(result.error);
    });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn("text-sm", dirty ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground")} role="status">
          {dirty
            ? `${changes} ${changes === 1 ? "alteração" : "alterações"} sem confirmar`
            : "Escala salva. Escolha as folgas e confirme."}
        </p>
        <div className="flex flex-wrap items-start gap-2">
          <Button
            variant="outline"
            onClick={copyPrevious}
            disabled={pending || previousWeek.length === 0}
            title={previousWeek.length === 0 ? "A semana anterior não tem folgas." : undefined}
          >
            <Copy /> Copiar semana anterior
          </Button>
          <Button variant="outline" onClick={clear} disabled={pending || isEmpty}>
            <Eraser /> Limpar
          </Button>
          <Button onClick={save} disabled={pending || !dirty}>
            <Check /> {pending ? "Confirmando…" : "Confirmar"}
          </Button>
          <SendScheduleButton weekStart={weekStart} emailConfigured={emailConfigured} blocked={dirty || pending} />
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <TableShell>
        {days.map((d) => (
          <EditableDay
            key={d.day}
            day={d.day}
            closed={d.closed}
            isToday={d.day === today}
            ids={draft[d.day] ?? []}
            names={names}
            members={members}
            colors={colors}
            myId={myId}
            disabled={pending}
            crowded={isCrowded((draft[d.day] ?? []).length, members.length)}
            teamSize={members.length}
            onChange={(ids) => update(d.day, ids)}
          />
        ))}
      </TableShell>

      <TeamLegend members={members} colors={colors} myId={myId} draft={draft} weekDays={days.map((d) => d.day)} month={month} />
    </div>
  );
}

function EditableDay({
  day,
  closed,
  isToday,
  ids,
  names,
  members,
  colors,
  myId,
  disabled,
  crowded,
  teamSize,
  onChange,
}: {
  day: string;
  closed: boolean;
  isToday: boolean;
  ids: string[];
  names: Map<string, string>;
  members: ScheduleMember[];
  colors: StaffColorMap;
  myId: string;
  disabled: boolean;
  crowded: boolean;
  teamSize: number;
  onChange: (ids: string[]) => void;
}) {
  const selectId = useId();
  const label = `${formatWeekday(day)}, ${formatDayMonthDate(day)}`;
  const people = ids
    .map((userId) => ({ userId, name: names.get(userId) || "Sem nome" }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const available = members.filter((m) => !ids.includes(m.userId));

  return (
    <DayRow
      day={day}
      closed={closed}
      isToday={isToday}
      warning={crowded ? `${people.length} de ${teamSize} pessoas de folga neste dia` : undefined}
    >
      {people.map((p) => (
        <PersonChip
          key={p.userId}
          {...p}
          colors={colors}
          isMe={p.userId === myId}
          onRemove={disabled ? undefined : () => onChange(ids.filter((id) => id !== p.userId))}
          removeLabel={`Tirar a folga de ${p.name} em ${label}`}
        />
      ))}
      {available.length > 0 && (
        <>
          <label htmlFor={selectId} className="sr-only">
            Adicionar folga em {label}
          </label>
          <select
            id={selectId}
            value=""
            disabled={disabled}
            className={selectClass}
            onChange={(e) => e.target.value && onChange([...ids, e.target.value])}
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
    </DayRow>
  );
}

function TableShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-background">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-muted-foreground">
          <tr>
            <th scope="col" className="w-28 px-3 py-3 font-medium sm:w-44 sm:px-4">
              Dia
            </th>
            <th scope="col" className="px-3 py-3 font-medium sm:px-4">
              De folga
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">{children}</tbody>
      </table>
    </div>
  );
}

function DayRow({
  day,
  closed,
  isToday,
  warning,
  children,
}: {
  day: string;
  closed: boolean;
  isToday: boolean;
  /** Aviso do dia (ex.: muita gente de folga). */
  warning?: string;
  children: React.ReactNode;
}) {
  return (
    <tr
      className={cn(
        isToday && "bg-primary/5",
        warning && "bg-amber-50 dark:bg-amber-400/10",
        closed && "bg-muted/40 text-muted-foreground",
      )}
      aria-current={isToday ? "date" : undefined}
    >
      <th scope="row" className="px-3 py-3 text-left align-top font-medium sm:px-4">
        <span className="capitalize">{formatWeekday(day)}</span>
        <span className="block text-xs font-normal text-muted-foreground">
          {formatDayMonthDate(day)}
          {isToday && " · hoje"}
        </span>
      </th>
      <td className="px-3 py-3 align-top sm:px-4">
        {closed ? (
          <span className="inline-flex items-center gap-1.5 text-sm italic">
            <Store className="size-4" aria-hidden /> Loja fechada
          </span>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">{children}</div>
            {warning && (
              <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                <AlertTriangle className="size-3.5" aria-hidden /> {warning}
              </p>
            )}
          </>
        )}
      </td>
    </tr>
  );
}

function PersonChip({
  userId,
  name,
  colors,
  isMe,
  onRemove,
  removeLabel,
}: {
  userId: string;
  name: string;
  colors: StaffColorMap;
  isMe: boolean;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border py-0.5 pl-3 text-sm font-medium",
        staffColor(colors, userId).className,
        onRemove ? "pr-1" : "pr-3",
        isMe && "ring-2 ring-primary/40",
      )}
    >
      {name}
      {isMe && <span className="text-xs font-normal opacity-75">(você)</span>}
      {onRemove && (
        <Button
          variant="ghost"
          size="icon-xs"
          className="rounded-full text-current hover:bg-black/10 dark:hover:bg-white/10"
          aria-label={removeLabel}
          onClick={onRemove}
        >
          <X />
        </Button>
      )}
    </span>
  );
}

/**
 * Legenda da equipe: cor de cada pessoa e quantas folgas ela tem na semana e no
 * mês, já contando o rascunho (o que ainda não foi confirmado).
 */
function TeamLegend({
  members,
  colors,
  myId,
  draft,
  weekDays,
  month,
}: {
  members: ScheduleMember[];
  colors: StaffColorMap;
  myId: string;
  draft: Draft;
  weekDays: string[];
  month: Props["month"];
}) {
  if (members.length === 0) return null;
  const inWeek = new Set(weekDays);
  const count = (userId: string) => {
    const week = weekDays.filter((day) => draft[day]?.includes(userId));
    const monthOutsideWeek = month.daysOff.filter((r) => r.userId === userId && !inWeek.has(r.day)).length;
    const monthInWeek = week.filter((day) => day >= month.first && day <= month.last).length;
    return { week: week.length, month: monthOutsideWeek + monthInWeek };
  };

  return (
    <section aria-labelledby="legenda-equipe" className="rounded-xl border bg-background p-4">
      <h2 id="legenda-equipe" className="mb-3 text-sm font-medium">
        Equipe <span className="font-normal text-muted-foreground">· folgas na semana / em {month.label}</span>
      </h2>
      <ul className="flex flex-wrap gap-2">
        {members.map((m) => {
          const c = count(m.userId);
          return (
            <li
              key={m.userId}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border py-0.5 pr-1 pl-3 text-sm font-medium",
                staffColor(colors, m.userId).className,
                m.userId === myId && "ring-2 ring-primary/40",
              )}
            >
              {m.name}
              <span
                className="rounded-full bg-background/70 px-2 text-xs font-normal tabular-nums dark:bg-black/20"
                aria-label={`${c.week} na semana, ${c.month} em ${month.label}`}
              >
                {c.week} / {c.month}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Quantas folgas entram ou saem em relação à escala salva. */
function countChanges(saved: Draft, draft: Draft) {
  let changes = 0;
  for (const day of new Set([...Object.keys(saved), ...Object.keys(draft)])) {
    const before = new Set(saved[day] ?? []);
    const after = new Set(draft[day] ?? []);
    for (const id of after) if (!before.has(id)) changes++;
    for (const id of before) if (!after.has(id)) changes++;
  }
  return changes;
}

/** Avisa antes de sair da página (fechar aba ou clicar num link) com rascunho não confirmado. */
function useUnsavedChangesGuard(dirty: boolean) {
  const confirm = useConfirm();
  const router = useRouter();
  useEffect(() => {
    if (!dirty) return;
    // Fechar/recarregar a aba: só o aviso padrão do navegador é permitido aqui.
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    // Links do site: segura o clique, pergunta e só então navega.
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const url = new URL(link.getAttribute("href")!, window.location.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      void confirm({
        title: "Sair sem confirmar a escala?",
        description: UNSAVED_WARNING,
        confirmLabel: "Sair sem salvar",
        cancelLabel: "Continuar editando",
        tone: "destructive",
      }).then((ok) => ok && router.push(url.pathname + url.search + url.hash));
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, confirm, router]);
}

function SendScheduleButton({
  weekStart,
  emailConfigured,
  blocked,
}: {
  weekStart: string;
  emailConfigured: boolean;
  blocked: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const confirm = useConfirm();

  const send = async () => {
    const ok = await confirm({
      title: "Enviar a escala por e-mail?",
      description: "Toda a equipe ativa recebe a escala desta semana.",
      confirmLabel: "Enviar",
    });
    if (!ok) return;
    startTransition(async () => {
      setError(null);
      const result = await sendScheduleEmailAction(weekStart);
      if (result.ok) notify(result.message ?? "Escala enviada.");
      else setError(result.error);
    });
  };

  const hint = !emailConfigured
    ? "Envio de e-mail ainda não configurado."
    : blocked
      ? "Confirme a escala antes de enviar."
      : null;

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="outline" onClick={send} disabled={pending || blocked || !emailConfigured} title={hint ?? undefined}>
        <Mail /> {pending ? "Enviando…" : "Enviar por e-mail"}
      </Button>
      {(hint || error) && (
        <p
          role={error ? "alert" : "status"}
          className={cn("max-w-56 text-right text-xs", error ? "text-destructive" : "text-muted-foreground")}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
