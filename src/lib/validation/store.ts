import { z } from "zod";
import { formatPhone, onlyDigits } from "@/lib/format";

export const STORE_ADDRESS_MAX = 300;
export const STORE_HOURS_MAX = 300;

const INSTAGRAM_USER = /^[A-Za-z0-9._]{1,30}$/;

/** "@papele", "papele", "instagram.com/papele/" ou o link completo → "papele". `null` se não reconhecer. */
export function instagramUsername(value: string): string | null {
  const v = value.trim().replace(/^@/, "");
  const fromUrl = v.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([^/?#]+)\/?(?:[?#].*)?$/i);
  const user = fromUrl ? fromUrl[1] : v;
  return INSTAGRAM_USER.test(user) ? user : null;
}

export const instagramUrl = (username: string) => `https://www.instagram.com/${username}`;

/** DDD + número (10 ou 11 dígitos), como digitado no painel. */
const phoneField = (label: string, optional = false) =>
  z
    .string()
    .trim()
    .refine(
      (v) => (optional && v === "") || [10, 11].includes(onlyDigits(v).length),
      `Informe o ${label} com DDD.`,
    );

/** Contato editado em Painel → Loja. Campos opcionais aceitam vazio. */
export const storeContactSchema = z.object({
  whatsapp: phoneField("WhatsApp"),
  phone: phoneField("telefone", true),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.union([z.literal(""), z.email({ error: "Informe um e-mail válido." }).max(254, "E-mail longo demais.")])),
  instagram: z
    .string()
    .trim()
    .refine((v) => v === "" || instagramUsername(v) !== null, "Use o @ do perfil ou o link do Instagram."),
});
export type StoreContactInput = z.input<typeof storeContactSchema>;

/** Valores salvos no banco → valores do formulário. */
export function storeContactFormValues(row: {
  whatsapp_number: string | null;
  phone_number: string | null;
  contact_email: string | null;
  instagram_url: string | null;
}): StoreContactInput {
  const wa = row.whatsapp_number ?? "";
  return {
    whatsapp: formatPhone(wa.length > 11 && wa.startsWith("55") ? wa.slice(2) : wa),
    phone: formatPhone(row.phone_number ?? ""),
    email: row.contact_email ?? "",
    instagram: row.instagram_url ? `@${instagramUsername(row.instagram_url) ?? ""}` : "",
  };
}

/** Telefone salvo (só dígitos) → "(83) 3222-1234", para exibir. */
export function displayPhone(digits: string | null | undefined): string | null {
  if (!digits) return null;
  return formatPhone(digits.length > 11 && digits.startsWith("55") ? digits.slice(2) : digits);
}
