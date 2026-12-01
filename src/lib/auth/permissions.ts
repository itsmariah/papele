import { hasAtLeast, type StoreRole } from "./roles";

/**
 * Permissões do painel (spec §8) e o papel mínimo de cada uma.
 * Use `can(role, "permissao")` para mostrar/ocultar e `requirePermission` (servidor) para proteger.
 */
export const PERMISSIONS = {
  "orders.view": "operator",
  "orders.update_status": "operator",
  "customers.view": "operator",
  "catalog.view": "operator",
  "schedule.view": "operator",
  "catalog.manage": "manager",
  "inventory.manage": "manager",
  "campaigns.manage": "manager",
  "delivery.manage": "manager",
  "reports.operational": "manager",
  "reports.financial": "owner",
  "reviews.manage": "owner",
  "team.manage": "owner",
  "schedule.manage": "owner",
  "store.settings": "owner",
} as const satisfies Record<string, StoreRole>;

export type Permission = keyof typeof PERMISSIONS;

/**
 * Funções que o papel "developer" NÃO terá, mesmo tendo nível de proprietário.
 * Vazio durante o desenvolvimento. Na entrega do projeto, adicione por exemplo:
 *   "reports.financial", "team.manage"
 * e espelhe a mesma restrição no banco (RLS/funções) quando a funcionalidade existir.
 */
const DEVELOPER_DENIED: readonly Permission[] = [];

export function can(role: StoreRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  if (role === "developer" && DEVELOPER_DENIED.includes(permission)) return false;
  return hasAtLeast(role, PERMISSIONS[permission]);
}
