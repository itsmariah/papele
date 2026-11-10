import type { OrderStatus } from "./labels";

/** Abas da lista de pedidos no painel (slug da URL → status incluídos). */
export const ORDER_TABS = {
  abertos: { label: "Em aberto", statuses: ["awaiting_confirmation", "confirmed", "preparing", "ready_for_pickup", "out_for_delivery"] },
  aguardando: { label: "Aguardando", statuses: ["awaiting_confirmation"] },
  "em-andamento": { label: "Em andamento", statuses: ["confirmed", "preparing", "ready_for_pickup", "out_for_delivery"] },
  concluidos: { label: "Concluídos", statuses: ["completed"] },
  cancelados: { label: "Cancelados", statuses: ["cancelled"] },
  todos: { label: "Todos", statuses: null },
} as const satisfies Record<string, { label: string; statuses: readonly OrderStatus[] | null }>;

export type OrderTab = keyof typeof ORDER_TABS;
export const DEFAULT_ORDER_TAB: OrderTab = "abertos";
export const ADMIN_ORDERS_PAGE_SIZE = 30;

export type AdminOrderFilters = { tab: OrderTab; q: string; page: number };

type SearchParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseAdminOrderFilters(sp: SearchParams): AdminOrderFilters {
  const tab = first(sp.status);
  const page = Number.parseInt(first(sp.pagina) ?? "1", 10);
  return {
    tab: tab && tab in ORDER_TABS ? (tab as OrderTab) : DEFAULT_ORDER_TAB,
    q: (first(sp.busca) ?? "").trim().slice(0, 80),
    page: Number.isFinite(page) && page >= 1 ? Math.min(page, 1000) : 1,
  };
}

export function adminOrdersHref(filters: Partial<AdminOrderFilters>) {
  const params = new URLSearchParams();
  if (filters.tab && filters.tab !== DEFAULT_ORDER_TAB) params.set("status", filters.tab);
  if (filters.q) params.set("busca", filters.q);
  if (filters.page && filters.page > 1) params.set("pagina", String(filters.page));
  const qs = params.toString();
  return qs ? `/admin/pedidos?${qs}` : "/admin/pedidos";
}

/** Escapa curingas do ILIKE (% _ \) digitados na busca. */
export const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Filtro `or()` do PostgREST buscando o termo em várias colunas (ILIKE).
 * Caracteres que quebram a sintaxe ou viram curinga são removidos, e o valor vai
 * entre aspas (aceita espaços). Retorna `null` se não sobrar termo.
 */
export function orIlike(columns: string[], term: string): string | null {
  const clean = term.replace(/[%_\\",()*]/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return null;
  return columns.map((c) => `${c}.ilike."%${clean}%"`).join(",");
}
