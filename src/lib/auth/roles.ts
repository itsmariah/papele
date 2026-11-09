/** Papéis da equipe (spec §8). Identificadores estáveis ↔ rótulos visíveis. */
export const STORE_ROLES = ["operator", "manager", "owner"] as const;
export type StoreRole = (typeof STORE_ROLES)[number];

export const ROLE_LABELS: Record<StoreRole, string> = {
  operator: "Atendente",
  manager: "Gerente",
  owner: "Proprietário",
};

const RANK: Record<StoreRole, number> = { operator: 1, manager: 2, owner: 3 };

/** `true` se `role` tem pelo menos o nível de `minimum`. Espelha public.role_rank() no banco. */
export function hasAtLeast(role: StoreRole, minimum: StoreRole) {
  return RANK[role] >= RANK[minimum];
}
