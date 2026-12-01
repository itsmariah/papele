/**
 * Datas da escala de folgas. Trabalha só com datas "AAAA-MM-DD" (sem horário),
 * em UTC, para não depender do fuso do servidor; "hoje" é o dia na loja.
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const todayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }); // AAAA-MM-DD
const weekdayFormat = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" });
const dayMonthFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const fullFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toIso = (date: Date) => date.toISOString().slice(0, 10);

export const isIsoDate = (value: unknown): value is string =>
  typeof value === "string" && ISO_DATE.test(value) && !Number.isNaN(toDate(value).getTime()) && toIso(toDate(value)) === value;

export const todayInStore = () => todayFormat.format(new Date());

export const addDays = (day: string, days: number) => toIso(new Date(toDate(day).getTime() + days * DAY_MS));

/** Segunda-feira da semana do dia informado. */
export function weekStart(day: string) {
  const weekday = toDate(day).getUTCDay(); // 0 = domingo
  return addDays(day, weekday === 0 ? -6 : 1 - weekday);
}

/** A loja não abre aos domingos: não há escala nesse dia. */
export const isStoreClosed = (day: string) => toDate(day).getUTCDay() === 0;

/** Os 7 dias (segunda a domingo) da semana que começa em `start`. */
export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i));

const monthFormat = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });

/** Primeiro e último dia do mês da data. */
export function monthBounds(day: string): [first: string, last: string] {
  const first = `${day.slice(0, 7)}-01`;
  const d = toDate(first);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  return [first, toIso(last)];
}

/** "dezembro" */
export const formatMonth = (day: string) => monthFormat.format(toDate(day));

/** "segunda-feira" */
export const formatWeekday = (day: string) => weekdayFormat.format(toDate(day));
/** "07/12" */
export const formatDayMonthDate = (day: string) => dayMonthFormat.format(toDate(day));
/** "07/12/2026" */
export const formatFullDate = (day: string) => fullFormat.format(toDate(day));

/**
 * Início e fim (exclusivo) do dia na loja, como instantes ISO — para filtrar
 * `created_at`. Paraíba: UTC−3 sem horário de verão.
 */
export function storeDayBounds(day: string): [start: string, end: string] {
  const start = Date.parse(`${day}T00:00:00-03:00`);
  return [new Date(start).toISOString(), new Date(start + DAY_MS).toISOString()];
}
