/**
 * Informações públicas da loja usadas na interface.
 * Dados comerciais marcados como pendentes na especificação (§2) devem vir,
 * no futuro, de `store_settings` no banco — estes valores são só fallback.
 */
export const siteConfig = {
  name: "Papelê",
  description: "Papelaria online: materiais escolares, escritório e presentes.",
  businessHours: [
    { label: "Segunda a sexta", hours: "08:00–18:00" },
    { label: "Sábado", hours: "08:00–13:00" },
    { label: "Domingo", hours: "Fechado" },
  ],
} as const;
