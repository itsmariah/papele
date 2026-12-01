import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarDays, Package, Receipt, Store } from "lucide-react";
import { Squiggle } from "@/components/decor/doodles";
import { can } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { formatCents } from "@/lib/format";
import { adminOrdersHref } from "@/lib/orders/admin-filters";
import type { OrderStatus } from "@/lib/orders/labels";
import { addDays, formatDayMonthDate, formatWeekday, isStoreClosed, storeDayBounds, todayInStore, weekStart } from "@/lib/schedule";
import { staffColor } from "@/lib/staff-colors";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { loadStaffColors, loadWeekSchedule } from "./folgas/data";

export const metadata: Metadata = { title: "Painel" };

/** Pedidos que contam como venda (confirmados em diante, sem cancelados). */
const SOLD: OrderStatus[] = ["confirmed", "preparing", "ready_for_pickup", "out_for_delivery", "completed"];
const LOW_STOCK_LIST = 5;

export default async function AdminPage() {
  const { user, role } = await requirePermission("orders.view");
  const show = {
    money: can(role, "reports.financial"),
    schedule: can(role, "schedule.view"),
    stock: can(role, "catalog.view"),
  };
  const today = todayInStore();

  const [queue, day, daysOff, stock] = await Promise.all([
    loadQueue(),
    loadToday(today),
    show.schedule ? loadDaysOffToday(today) : null,
    show.stock ? loadStock() : null,
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="relative font-heading text-2xl font-semibold">
          Visão geral
          <Squiggle className="absolute -bottom-1.5 left-0 h-2 w-full text-primary/70" />
        </h1>
        <p className="text-sm text-muted-foreground">
          <span className="capitalize">{formatWeekday(today)}</span>, {formatDayMonthDate(today)}
        </p>
      </div>

      <section aria-labelledby="fila" className="flex flex-col gap-3">
        <h2 id="fila" className="text-sm font-medium text-muted-foreground">
          Fila de pedidos agora
        </h2>
        <ul className="grid gap-4 sm:grid-cols-3">
          {queue.map((card) => (
            <li key={card.label}>
              <Link
                href={card.href}
                className={cn(
                  "flex h-full flex-col gap-2 rounded-xl border bg-background p-5 transition-colors hover:border-primary",
                  card.highlight && card.value > 0 && "border-primary/50 bg-primary/5",
                )}
              >
                <span className="text-sm text-muted-foreground">{card.label}</span>
                <span className={cn("text-3xl font-semibold", card.highlight && card.value > 0 && "text-primary")}>
                  {card.value}
                </span>
                <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary">
                  Ver pedidos <ArrowRight className="size-3.5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Hoje" icon={Receipt}>
          <dl className="grid grid-cols-2 gap-4">
            <Stat label="Pedidos" value={String(day.today.orders)} compare={`ontem: ${day.yesterday.orders}`} />
            {show.money && (
              <>
                <Stat
                  label="Vendido"
                  value={formatCents(day.today.soldCents)}
                  compare={`ontem: ${formatCents(day.yesterday.soldCents)}`}
                />
                <Stat
                  label="Ticket médio"
                  value={day.today.soldCount ? formatCents(Math.round(day.today.soldCents / day.today.soldCount)) : "—"}
                />
              </>
            )}
            <Stat label="Cancelados" value={String(day.today.cancelled)} />
          </dl>
          {show.money && (
            <p className="mt-3 text-xs text-muted-foreground">Vendido = pedidos feitos hoje e já confirmados (sem cancelados).</p>
          )}
        </Panel>

        {daysOff && (
          <Panel title="De folga hoje" icon={CalendarDays} href="/admin/folgas" linkLabel="Ver escala">
            {isStoreClosed(today) ? (
              <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground italic">
                <Store className="size-4" aria-hidden /> Loja fechada hoje
              </p>
            ) : daysOff.people.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ninguém de folga — equipe completa.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {daysOff.people.map((p) => (
                  <li
                    key={p.userId}
                    className={cn(
                      "rounded-full border px-3 py-0.5 text-sm font-medium",
                      staffColor(daysOff.colors, p.userId).className,
                      p.userId === user.id && "ring-2 ring-primary/40",
                    )}
                  >
                    {p.name}
                    {p.userId === user.id && <span className="ml-1 text-xs font-normal opacity-75">(você)</span>}
                  </li>
                ))}
              </ul>
            )}
            {daysOff.tomorrow.length > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                Amanhã: {daysOff.tomorrow.map((p) => p.name.split(" ")[0]).join(", ")}
              </p>
            )}
          </Panel>
        )}

        {stock && (
          <Panel title="Estoque" icon={Package} href="/admin/estoque?ver=baixo" linkLabel="Ver estoque baixo">
            {stock.low === 0 ? (
              <p className="text-sm text-muted-foreground">Tudo com estoque acima do mínimo.</p>
            ) : (
              <>
                <p className="flex items-center gap-1.5 text-sm">
                  <AlertTriangle className="size-4 text-amber-600" aria-hidden />
                  <span>
                    <strong>{stock.low}</strong> {stock.low === 1 ? "produto" : "produtos"} com estoque baixo
                    {stock.out > 0 && (
                      <>
                        {" "}
                        · <strong className="text-destructive">{stock.out}</strong> {stock.out === 1 ? "esgotado" : "esgotados"}
                      </>
                    )}
                  </span>
                </p>
                <ul className="mt-3 divide-y text-sm">
                  {stock.items.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-1.5">
                      <span className="truncate">{p.name}</span>
                      <span
                        className={cn(
                          "shrink-0 tabular-nums",
                          p.stock_quantity === 0 ? "font-medium text-destructive" : "text-muted-foreground",
                        )}
                      >
                        {p.stock_quantity === 0 ? "esgotado" : `${p.stock_quantity} un.`}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Panel>
        )}
      </div>
    </div>
  );
}

function Panel({
  title,
  icon: Icon,
  href,
  linkLabel,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  linkLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col rounded-xl border bg-background p-5">
      <h2 className="mb-4 flex items-center gap-2 font-medium">
        <Icon className="size-4 text-primary" /> {title}
      </h2>
      <div className="flex-1">{children}</div>
      {href && (
        <Link href={href} className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          {linkLabel} <ArrowRight className="size-3.5" />
        </Link>
      )}
    </section>
  );
}

function Stat({ label, value, compare }: { label: string; value: string; compare?: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
      {compare && <dd className="text-xs text-muted-foreground">{compare}</dd>}
    </div>
  );
}

async function loadQueue() {
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const count = (statuses: OrderStatus[]) =>
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", store.id).in("status", statuses);

  const [awaiting, inProgress, handoff] = await Promise.all([
    count(["awaiting_confirmation"]),
    count(["confirmed", "preparing"]),
    count(["ready_for_pickup", "out_for_delivery"]),
  ]);
  return [
    { label: "Aguardando confirmação", value: awaiting.count ?? 0, href: adminOrdersHref({ tab: "aguardando" }), highlight: true },
    { label: "Confirmados / em preparo", value: inProgress.count ?? 0, href: adminOrdersHref({ tab: "em-andamento" }) },
    { label: "Prontos ou em entrega", value: handoff.count ?? 0, href: adminOrdersHref({ tab: "em-andamento" }) },
  ];
}

type DayTotals = { orders: number; cancelled: number; soldCount: number; soldCents: number };

/** Pedidos feitos hoje e ontem (fuso da loja), somados aqui — o volume diário é pequeno. */
async function loadToday(today: string) {
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const [yesterdayStart] = storeDayBounds(addDays(today, -1));
  const [todayStart, todayEnd] = storeDayBounds(today);
  const { data, error } = await supabase
    .from("orders")
    .select("status, total_cents, created_at")
    .eq("store_id", store.id)
    .gte("created_at", yesterdayStart)
    .lt("created_at", todayEnd);
  if (error) console.error("dashboard orders", error);

  const empty = (): DayTotals => ({ orders: 0, cancelled: 0, soldCount: 0, soldCents: 0 });
  const totals = { today: empty(), yesterday: empty() };
  const todayStartMs = Date.parse(todayStart);
  for (const o of data ?? []) {
    const bucket = Date.parse(o.created_at) >= todayStartMs ? totals.today : totals.yesterday;
    if (o.status === "cancelled") {
      bucket.cancelled++;
      continue;
    }
    bucket.orders++;
    if (SOLD.includes(o.status)) {
      bucket.soldCount++;
      bucket.soldCents += o.total_cents;
    }
  }
  return totals;
}

async function loadDaysOffToday(today: string) {
  const tomorrow = addDays(today, 1);
  const [thisWeek, nextWeek, colors] = await Promise.all([
    loadWeekSchedule(weekStart(today)),
    // Domingo → amanhã já é a próxima semana.
    weekStart(tomorrow) !== weekStart(today) ? loadWeekSchedule(weekStart(tomorrow)) : null,
    loadStaffColors(),
  ]);
  const find = (day: string) => [...thisWeek.days, ...(nextWeek?.days ?? [])].find((d) => d.day === day)?.people ?? [];
  return { people: find(today), tomorrow: find(tomorrow), colors };
}

async function loadStock() {
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const base = () =>
    supabase.from("products").select("id", { count: "exact", head: true }).eq("store_id", store.id).neq("status", "archived");
  const [low, out, items] = await Promise.all([
    base().eq("low_stock", true),
    base().eq("stock_quantity", 0),
    supabase
      .from("products")
      .select("id, name, stock_quantity")
      .eq("store_id", store.id)
      .neq("status", "archived")
      .eq("low_stock", true)
      .order("stock_quantity", { ascending: true })
      .order("name")
      .limit(LOW_STOCK_LIST),
  ]);
  return { low: low.count ?? 0, out: out.count ?? 0, items: items.data ?? [] };
}
