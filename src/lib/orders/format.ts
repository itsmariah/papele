import type { Json } from "@/lib/supabase/database.types";

type AddressLike = {
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  cep?: string;
  reference?: string;
};

function asAddress(value: Json | null | undefined): AddressLike | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: AddressLike = {};
  for (const key of ["street", "number", "complement", "neighborhood", "city", "state", "cep", "reference"] as const) {
    const v = (value as Record<string, Json | undefined>)[key];
    if (typeof v === "string" && v.trim()) out[key] = v.trim();
  }
  return out.street ? out : null;
}

/** Linhas de um endereço salvo em jsonb (snapshot do pedido ou endereço da loja). */
export function addressLines(value: Json | null | undefined): string[] | null {
  const a = asAddress(value);
  if (!a) return null;
  const lines = [
    [a.street, a.number].filter(Boolean).join(", ") + (a.complement ? ` — ${a.complement}` : ""),
    [a.neighborhood, a.city && a.state ? `${a.city}/${a.state}` : a.city].filter(Boolean).join(", "),
  ];
  if (a.cep) lines.push(`CEP ${a.cep.replace(/^(\d{5})(\d{3})$/, "$1-$2")}`);
  if (a.reference) lines.push(`Referência: ${a.reference}`);
  return lines.filter(Boolean);
}

/** Endereço da loja (store_settings.address, texto livre do painel), ou `null` se ainda não configurado. */
export function formatStoreAddress(value: Json | null | undefined): string | null {
  if (typeof value === "string") return value.trim() || null;
  // Formato antigo (jsonb), antes da migration 20261110000008.
  const lines = addressLines(value);
  return lines ? lines.slice(0, 2).join(" — ") : null;
}

/** A reserva de estoque do pedido ainda está no prazo? (só em código já dinâmico) */
export function isReservationActive(reservedUntil: Date | null): reservedUntil is Date {
  return reservedUntil !== null && reservedUntil.getTime() > Date.now();
}

/** Soma das reservas ainda no prazo (as vencidas já não seguram estoque). Só em código dinâmico. */
export function sumActiveReservations(rows: { quantity: number; expires_at: string }[]): number {
  const now = Date.now();
  return rows.reduce((sum, r) => (new Date(r.expires_at).getTime() > now ? sum + r.quantity : sum), 0);
}
