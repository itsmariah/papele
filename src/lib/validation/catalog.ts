import { z } from "zod";

/** "Caderno 10 Matérias!" → "caderno-10-materias" */
export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** "1.234,56" | "12,9" | "12.90" | "12" → centavos; `null` se inválido. */
export function parseBrlToCents(value: string): number | null {
  const clean = value.replace(/[R$\s]/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(clean)) return null;
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const cents = Math.round(Number(normalized) * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}

/** 1290 → "12,90" (para preencher o campo de preço). */
export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

const slugSchema = z
  .string()
  .trim()
  .max(80, "Use até 80 caracteres.")
  .regex(/^[a-z0-9-]*$/, "Use só letras minúsculas, números e hífen.");

export const PRODUCT_STATUSES = ["draft", "active", "archived"] as const;
export const PRODUCT_STATUS_LABELS: Record<(typeof PRODUCT_STATUSES)[number], string> = {
  draft: "Rascunho",
  active: "À venda",
  archived: "Arquivado",
};

const dateField = z.union([z.iso.date("Data inválida."), z.literal("")]);

export const productSchema = z
  .object({
    name: z.string().trim().min(1, "Informe o nome.").max(160, "Use até 160 caracteres."),
    slug: slugSchema,
    sku: z.string().trim().max(40, "Use até 40 caracteres."),
    description: z.string().trim().max(5000, "Use até 5000 caracteres."),
    categoryId: z.union([z.uuid(), z.literal("")]),
    subcategoryIds: z.array(z.uuid()).max(30),
    price: z
      .string()
      .trim()
      .min(1, "Informe o preço.")
      .refine((v) => parseBrlToCents(v) !== null, "Preço inválido. Ex.: 12,90"),
    status: z.enum(PRODUCT_STATUSES),
    featured: z.boolean(),
    lowStockThreshold: z.coerce.number<string | number>().int("Use um número inteiro.").min(0).max(10000),
    /** Só no cadastro; depois o estoque muda por ajuste (com histórico). */
    initialStock: z.coerce.number<string | number>().int("Use um número inteiro.").min(0).max(100000),
    /** Promoção: preço "por" opcional e período opcional (dias inteiros, no fuso da loja). */
    salePrice: z.string().trim(),
    saleStart: dateField,
    saleEnd: dateField,
  })
  .superRefine((data, ctx) => {
    const price = parseBrlToCents(data.price);
    if (data.salePrice) {
      const sale = parseBrlToCents(data.salePrice);
      if (sale === null) ctx.addIssue({ code: "custom", path: ["salePrice"], message: "Preço inválido. Ex.: 9,90" });
      else if (price !== null && sale >= price) {
        ctx.addIssue({ code: "custom", path: ["salePrice"], message: "A promoção precisa ser menor que o preço normal." });
      }
    } else if (data.saleStart || data.saleEnd) {
      ctx.addIssue({ code: "custom", path: ["salePrice"], message: "Informe o preço promocional ou apague as datas." });
    }
    if (data.saleStart && data.saleEnd && data.saleEnd < data.saleStart) {
      ctx.addIssue({ code: "custom", path: ["saleEnd"], message: "O fim precisa ser depois do início." });
    }
  });
export type ProductInput = z.input<typeof productSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Informe o nome.").max(80, "Use até 80 caracteres."),
  slug: slugSchema,
  description: z.string().trim().max(300, "Use até 300 caracteres."),
  position: z.coerce.number<string | number>().int().min(0).max(1000),
  active: z.boolean(),
});
export type CategoryInput = z.input<typeof categorySchema>;

export const subcategorySchema = z.object({
  name: z.string().trim().min(1, "Informe o nome.").max(60, "Use até 60 caracteres."),
  slug: slugSchema,
  position: z.coerce.number<string | number>().int().min(0).max(1000),
  active: z.boolean(),
});
export type SubcategoryInput = z.input<typeof subcategorySchema>;

export const stockAdjustmentSchema = z.object({
  delta: z.coerce
    .number<string | number>()
    .int("Use um número inteiro.")
    .refine((n) => n !== 0, "Informe uma quantidade diferente de zero.")
    .refine((n) => Math.abs(n) <= 100000, "Quantidade muito grande."),
  note: z.string().trim().max(300, "Use até 300 caracteres."),
});
export type StockAdjustmentInput = z.input<typeof stockAdjustmentSchema>;
