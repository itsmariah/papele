"use client";

import { useEffect, useId, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowDownAZ, Check, ChevronsRight, Copy, Eraser, Mail, Store, X } from "lucide-react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useConfirm } from "@/components/feedback/confirm-dialog";
import { notify } from "@/components/feedback/toaster";
import { Button, buttonVariants } from "@/components/ui/button";
import { addDays, formatDayMonthDate, formatFullDate, formatWeekday, isStoreClosed } from "@/lib/schedule";
import { staffColor, type StaffColorMap } from "@/lib/staff-colors";
import { cn } from "@/lib/utils";
import { saveWeekScheduleAction, sendScheduleEmailAction, type SendScope } from "./actions";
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
  /** Semanas seguintes já montadas (início de cada uma), para enviar junto por e-mail. */
  upcomingWeeks: string[];
  /** Folgas salvas no mês da semana (para a contagem por pessoa). */
  month: { label: string; first: string; last: string; daysOff: { userId: string; day: string }[] };
};

/** Arrastar e soltar: quem está sendo arrastado e de qual dia (null = da legenda). */
const DRAG_TYPE = "application/x-papele-folga";
type DragPayload = { userId: string; from: string | null };
type Dnd = {
  dragging: DragPayload | null;
  over: string | null;
  start: (e: React.DragEvent, payload: DragPayload) => void;
  end: () => void;
  /** Props de área de soltar: um dia ou a legenda (null = remover a folga). */
  zone: (target: string | null, enabled: boolean) => React.HTMLAttributes<HTMLElement>;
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
function ScheduleEditor({
  weekStart,
  days,
  today,
  members,
  colors,
  myId,
  emailConfigured,
  previousWeek,
  upcomingWeeks,
  month,
}: Props) {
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

  const openDays = days.filter((d) => !d.closed).map((d) => d.day);

  // Equipe em ordem alfabética, dividida por igual entre os dias abertos (os primeiros dias ficam com a sobra).
  const fillAlphabetical = () => {
    setError(null);
    const before = draft;
    const next: Draft = Object.fromEntries(days.map((d) => [d.day, []]));
    const base = Math.floor(members.length / openDays.length);
    const extra = members.length % openDays.length;
    let i = 0;
    openDays.forEach((day, index) => {
      const size = base + (index < extra ? 1 : 0);
      next[day] = members.slice(i, i + size).map((m) => m.userId);
      i += size;
    });
    setDraft(next);
    notify("Folgas em ordem alfabética.", { description: "Ajuste o que precisar e confirme.", undo: () => setDraft(before) });
  };

  // Rodízio: quem folgou num dia da semana anterior folga no próximo dia aberto; o último volta para o primeiro.
  const shiftPrevious = () => {
    setError(null);
    const before = draft;
    const active = new Set(members.map((m) => m.userId));
    const weekDays = days.map((d) => d.day);
    const next: Draft = Object.fromEntries(weekDays.map((day) => [day, []]));
    for (const r of previousWeek) {
      if (!active.has(r.userId)) continue;
      const index = weekDays.indexOf(addDays(r.day, 7));
      if (index < 0) continue;
      for (let step = 1; step <= weekDays.length; step++) {
        const day = weekDays[(index + step) % weekDays.length];
        if (openDays.includes(day)) {
          if (!next[day].includes(r.userId)) next[day].push(r.userId);
          break;
        }
      }
    }
    setDraft(next);
    notify("Folgas avançadas um dia.", { description: "Ajuste o que precisar e confirme.", undo: () => setDraft(before) });
  };

  /**
   * Solta alguém: da legenda num dia = adiciona; de um dia em outro = move;
   * de um dia na legenda = remove. Tudo no rascunho.
   */
  const drop = ({ userId, from }: DragPayload, target: string | null) => {
    if (from === target) return;
    setError(null);
    setDraft((prev) => {
      const next = { ...prev };
      if (from) next[from] = (next[from] ?? []).filter((id) => id !== userId);
      if (target && !(next[target] ?? []).includes(userId)) next[target] = [...(next[target] ?? []), userId];
      return next;
    });
  };

  const [dragging, setDragging] = useState<DragPayload | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const LEGEND = "__legenda__";
  const dnd: Dnd = {
    dragging,
    over,
    start: (e, payload) => {
      e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(payload));
      e.dataTransfer.effectAllowed = "move";
      setDragging(payload);
    },
    end: () => {
      setDragging(null);
      setOver(null);
    },
    zone: (target, enabled) => {
      const key = target ?? LEGEND;
      if (!enabled || pending) return {};
      return {
        onDragOver: (e) => {
          if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (over !== key) setOver(key);
        },
        onDragLeave: (e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver((o) => (o === key ? null : o));
        },
        onDrop: (e) => {
          e.preventDefault();
          setOver(null);
          setDragging(null);
          try {
            drop(JSON.parse(e.dataTransfer.getData(DRAG_TYPE)) as DragPayload, target);
          } catch {
            // Não era um nome da escala.
          }
        },
      };
    },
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
          <Button
            variant="outline"
            onClick={shiftPrevious}
            disabled={pending || previousWeek.length === 0}
            title={
              previousWeek.length === 0
                ? "A semana anterior não tem folgas."
                : "Quem folgou segunda na semana anterior folga terça, e assim por diante; quem folgou sábado folga segunda."
            }
          >
            <ChevronsRight /> Pular um dia
          </Button>
          <Button
            variant="outline"
            onClick={fillAlphabetical}
            disabled={pending || members.length === 0 || openDays.length === 0}
            title="Divide a equipe, em ordem alfabética, entre segunda e sábado."
          >
            <ArrowDownAZ /> Ordem alfabética
          </Button>
          <Button variant="outline" onClick={clear} disabled={pending || isEmpty}>
            <Eraser /> Limpar
          </Button>
          <Button onClick={save} disabled={pending || !dirty}>
            <Check /> {pending ? "Confirmando…" : "Confirmar"}
          </Button>
          <SendScheduleButton
            weekStart={weekStart}
            upcomingWeeks={upcomingWeeks}
            emailConfigured={emailConfigured}
            blocked={dirty || pending}
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <TeamLegend
        members={members}
        colors={colors}
        myId={myId}
        draft={draft}
        weekDays={days.map((d) => d.day)}
        month={month}
        dnd={dnd}
        disabled={pending}
      />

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
            dnd={dnd}
            onChange={(ids) => update(d.day, ids)}
          />
        ))}
      </TableShell>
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
  dnd,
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
  dnd: Dnd;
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
      dropZone={dnd.zone(day, !closed)}
      dropActive={dnd.over === day}
      dropHint={dnd.dragging !== null && dnd.dragging.from !== day && !closed}
    >
      {people.map((p) => (
        <PersonChip
          key={p.userId}
          {...p}
          colors={colors}
          isMe={p.userId === myId}
          onDragStart={disabled ? undefined : (e) => dnd.start(e, { userId: p.userId, from: day })}
          onDragEnd={dnd.end}
          dragging={dnd.dragging?.userId === p.userId && dnd.dragging.from === day}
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
  dropZone,
  dropActive,
  dropHint,
  children,
}: {
  day: string;
  closed: boolean;
  isToday: boolean;
  /** Aviso do dia (ex.: muita gente de folga). */
  warning?: string;
  /** Arrastar e soltar (só no editor). */
  dropZone?: React.HTMLAttributes<HTMLElement>;
  dropActive?: boolean;
  dropHint?: boolean;
  children: React.ReactNode;
}) {
  return (
    <tr
      {...dropZone}
      className={cn(
        "transition-colors",
        isToday && "bg-primary/5",
        warning && "bg-amber-50 dark:bg-amber-400/10",
        closed && "bg-muted/40 text-muted-foreground",
        dropHint && "outline-2 -outline-offset-2 outline-dashed outline-primary/30",
        dropActive && "bg-primary/10 outline-primary",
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
  onDragStart,
  onDragEnd,
  dragging,
}: {
  userId: string;
  name: string;
  colors: StaffColorMap;
  isMe: boolean;
  onRemove?: () => void;
  removeLabel?: string;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
  dragging?: boolean;
}) {
  return (
    <span
      draggable={Boolean(onDragStart)}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      title={onDragStart ? "Arraste para outro dia ou de volta para a equipe" : undefined}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border py-0.5 pl-3 text-sm font-medium",
        staffColor(colors, userId).className,
        onRemove ? "pr-1" : "pr-3",
        isMe && "ring-2 ring-primary/40",
        onDragStart && "cursor-grab active:cursor-grabbing",
        dragging && "opacity-40",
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
  dnd,
  disabled,
}: {
  members: ScheduleMember[];
  colors: StaffColorMap;
  myId: string;
  draft: Draft;
  weekDays: string[];
  month: Props["month"];
  dnd: Dnd;
  disabled: boolean;
}) {
  if (members.length === 0) return null;
  const inWeek = new Set(weekDays);
  const count = (userId: string) => {
    const week = weekDays.filter((day) => draft[day]?.includes(userId));
    const monthOutsideWeek = month.daysOff.filter((r) => r.userId === userId && !inWeek.has(r.day)).length;
    const monthInWeek = week.filter((day) => day >= month.first && day <= month.last).length;
    return { week: week.length, month: monthOutsideWeek + monthInWeek };
  };

  // A legenda recebe nomes arrastados de um dia (para tirar a folga).
  const fromDay = dnd.dragging?.from != null;
  return (
    <section
      aria-labelledby="legenda-equipe"
      {...dnd.zone(null, fromDay)}
      className={cn(
        "rounded-xl border bg-background p-4 transition-colors",
        fromDay && "border-dashed border-destructive/50",
        fromDay && dnd.over === "__legenda__" && "bg-destructive/5",
      )}
    >
      <h2 id="legenda-equipe" className="mb-1 text-sm font-medium">
        Equipe <span className="font-normal text-muted-foreground">· folgas na semana / em {month.label}</span>
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">
        {fromDay
          ? "Solte aqui para tirar a folga."
          : "Arraste um nome para um dia para dar folga; entre dias para mudar; de volta para cá para tirar."}
      </p>
      <ul className="flex flex-wrap gap-2">
        {members.map((m) => {
          const c = count(m.userId);
          return (
            <li
              key={m.userId}
              draggable={!disabled}
              onDragStart={(e) => dnd.start(e, { userId: m.userId, from: null })}
              onDragEnd={dnd.end}
              title="Arraste para um dia para dar folga"
              className={cn(
                "inline-flex items-center gap-2 rounded-full border py-0.5 pr-1 pl-3 text-sm font-medium",
                staffColor(colors, m.userId).className,
                m.userId === myId && "ring-2 ring-primary/40",
                !disabled && "cursor-grab active:cursor-grabbing",
                dnd.dragging?.userId === m.userId && dnd.dragging.from === null && "opacity-40",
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
  upcomingWeeks,
  emailConfigured,
  blocked,
}: {
  weekStart: string;
  upcomingWeeks: string[];
  emailConfigured: boolean;
  blocked: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<SendScope>("week");
  const scopeName = useId();

  const send = () => {
    setOpen(false);
    startTransition(async () => {
      setError(null);
      const result = await sendScheduleEmailAction(weekStart, upcomingWeeks.length ? scope : "week");
      if (result.ok) notify(result.message ?? "Escala enviada.");
      else setError(result.error);
    });
  };

  const hint = !emailConfigured
    ? "Envio de e-mail ainda não configurado."
    : blocked
      ? "Confirme a escala antes de enviar."
      : null;

  const lastWeek = upcomingWeeks[upcomingWeeks.length - 1];
  const options: { value: SendScope; label: string; detail: string }[] = [
    {
      value: "week",
      label: "Só esta semana",
      detail: `${formatDayMonthDate(weekStart)} a ${formatFullDate(addDays(weekStart, 6))}`,
    },
    {
      value: "upcoming",
      label: `Esta e as próximas ${upcomingWeeks.length === 1 ? "semana montada" : `${upcomingWeeks.length} semanas montadas`}`,
      detail: lastWeek ? `${formatDayMonthDate(weekStart)} a ${formatFullDate(addDays(lastWeek, 6))}, num e-mail só` : "",
    },
  ];

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="outline"
        onClick={() => {
          setScope("week");
          setOpen(true);
        }}
        disabled={pending || blocked || !emailConfigured}
        title={hint ?? undefined}
      >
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

      <AlertDialog.Root open={open} onOpenChange={setOpen}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="fixed inset-0 z-50 min-h-dvh bg-black/40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 flex w-[26rem] max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl border bg-background p-5 shadow-xl transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
            <div className="flex flex-col gap-1.5">
              <AlertDialog.Title className="font-heading text-lg font-semibold">Enviar a escala por e-mail?</AlertDialog.Title>
              <AlertDialog.Description className="text-sm text-muted-foreground">
                Toda a equipe ativa recebe a escala.
              </AlertDialog.Description>
            </div>
            {upcomingWeeks.length > 0 && (
              <fieldset className="flex flex-col gap-2">
                <legend className="sr-only">O que enviar</legend>
                {options.map((o) => (
                  <label
                    key={o.value}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition-colors",
                      scope === o.value ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                    )}
                  >
                    <input
                      type="radio"
                      name={scopeName}
                      value={o.value}
                      checked={scope === o.value}
                      onChange={() => setScope(o.value)}
                      className="mt-0.5 accent-primary"
                    />
                    <span className="flex flex-col">
                      <span className="font-medium">{o.label}</span>
                      <span className="text-xs text-muted-foreground">{o.detail}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <AlertDialog.Close className={buttonVariants({ variant: "outline" })}>Cancelar</AlertDialog.Close>
              <Button onClick={send}>
                <Mail /> Enviar
              </Button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  );
}
