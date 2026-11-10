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
  /**
   * Redes e contato — PENDENTE: preencher com os endereços reais da loja.
   * Vazio = o link aparece, mas leva para "#" (marcado como indisponível para leitores de tela).
   * Ex.: instagram: "https://instagram.com/papele", whatsapp: "https://wa.me/5583999999999"
   */
  social: {
    instagram: "",
    whatsapp: "",
    email: "",
  },
} as const;

export type SocialNetwork = keyof typeof siteConfig.social;
