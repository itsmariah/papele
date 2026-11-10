import { z } from "zod";
import { onlyDigits } from "@/lib/format";

export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

const required = (label: string, max = 120) =>
  z
    .string()
    .trim()
    .min(1, { error: `Informe ${label}.` })
    .max(max, { error: `Máximo de ${max} caracteres.` });

/** Endereço completo — todos os campos obrigatórios (spec §4.1). */
export const addressSchema = z.object({
  label: z.string().trim().max(40).optional().default("Casa"),
  cep: z
    .string()
    .transform(onlyDigits)
    .pipe(z.string().length(8, { error: "CEP deve ter 8 dígitos." })),
  street: required("a rua/avenida"),
  number: required("o número", 20),
  complement: required("o complemento (ex.: Apto 101, Casa, Bloco B)"),
  neighborhood: required("o bairro", 80),
  city: required("a cidade", 80),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.enum(UFS, { error: "Selecione um estado válido." })),
  reference: required("um ponto de referência", 160),
});

export type AddressInput = z.input<typeof addressSchema>;
export type Address = z.output<typeof addressSchema>;

export const emptyAddress: AddressInput = {
  label: "Casa",
  cep: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "",
  state: "",
  reference: "",
};
