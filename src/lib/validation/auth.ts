import { z } from "zod";
import { onlyDigits } from "@/lib/format";
import { addressSchema } from "./address";

const email = z.string().trim().toLowerCase().pipe(z.email({ error: "Informe um e-mail válido." }));

const password = z
  .string()
  .min(8, { error: "A senha precisa ter pelo menos 8 caracteres." })
  .max(72, { error: "Máximo de 72 caracteres." });

export const phoneSchema = z
  .string()
  .transform(onlyDigits)
  .pipe(z.string().regex(/^[1-9]{2}9?[0-9]{8}$/, { error: "Informe DDD + número, ex.: (83) 99999-8888." }));

export const fullNameSchema = z
  .string()
  .trim()
  .min(3, { error: "Informe seu nome completo." })
  .max(120)
  .refine((v) => v.split(/\s+/).length >= 2, { error: "Informe nome e sobrenome." });

export const signInSchema = z.object({
  email,
  password: z.string().min(1, { error: "Informe sua senha." }),
});

export const signUpSchema = z
  .object({
    fullName: fullNameSchema,
    email,
    phone: phoneSchema,
    password,
    confirmPassword: z.string(),
    address: addressSchema,
  })
  .refine((v) => v.password === v.confirmPassword, {
    error: "As senhas não conferem.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({ email });

export const newPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    error: "As senhas não conferem.",
    path: ["confirmPassword"],
  });

export const profileSchema = z.object({ fullName: fullNameSchema, phone: phoneSchema });

export type SignInInput = z.input<typeof signInSchema>;
export type SignUpInput = z.input<typeof signUpSchema>;
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;
export type NewPasswordInput = z.input<typeof newPasswordSchema>;
export type ProfileInput = z.input<typeof profileSchema>;
