export const onlyDigits = (value: string) => value.replace(/\D/g, "");

/** 58051000 → 58051-000 */
export function formatCep(value: string) {
  const d = onlyDigits(value).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

/** 83999998888 → (83) 99999-8888 */
export function formatPhone(value: string) {
  const d = onlyDigits(value).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatCents = (cents: number) => brl.format(cents / 100);

// Horário da loja (Paraíba, UTC−3) — independe do fuso do servidor.
const STORE_TIME_ZONE = "America/Fortaleza";
const dateTimeShort = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: STORE_TIME_ZONE });
const dateShort = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: STORE_TIME_ZONE });
const timeOnly = new Intl.DateTimeFormat("pt-BR", { timeStyle: "short", timeZone: STORE_TIME_ZONE });

/** 10/11/2026 14:35 */
export const formatDateTime = (iso: string | Date) => dateTimeShort.format(new Date(iso));
/** 10/11 */
export const formatDayMonth = (iso: string | Date) => dateShort.format(new Date(iso));
/** 14:35 */
export const formatTime = (iso: string | Date) => timeOnly.format(new Date(iso));

/** Telefone salvo (só dígitos, DDD + número) → dígitos para wa.me (com 55). */
export function whatsAppDigits(phone: string | null | undefined): string | null {
  const d = onlyDigits(phone ?? "");
  if (d.length === 10 || d.length === 11) return `55${d}`;
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return d;
  return null;
}
