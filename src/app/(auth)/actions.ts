"use server";

import { redirect } from "next/navigation";
import { invalid, type ActionResult } from "@/lib/actions";
import { authErrorMessage } from "@/lib/auth/errors";
import { safeNext } from "@/lib/auth/redirect";
import { getOrigin } from "@/lib/request";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  newPasswordSchema,
  signInSchema,
  signUpSchema,
  type ForgotPasswordInput,
  type NewPasswordInput,
  type SignInInput,
  type SignUpInput,
} from "@/lib/validation/auth";

export async function signInAction(input: SignInInput, next?: string): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, error: authErrorMessage(error) };

  redirect(safeNext(next));
}

export async function signUpAction(input: SignUpInput, next?: string): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const { fullName, email, phone, password, address } = parsed.data;
  const supabase = await createClient();
  const origin = await getOrigin();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Lido pelo trigger handle_new_user(), que cria perfil e endereço padrão.
      data: { full_name: fullName, phone, address },
      emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(safeNext(next))}`,
    },
  });
  if (error) return { ok: false, error: authErrorMessage(error) };

  // Confirmação de e-mail desativada no Supabase → já entra logado.
  if (data.session) redirect(safeNext(next));

  // Mensagem neutra: o Supabase não revela se o e-mail já tinha conta.
  return {
    ok: true,
    message: `Enviamos um link de confirmação para ${email}. Abra o e-mail para ativar sua conta.`,
  };
}

export async function forgotPasswordAction(input: ForgotPasswordInput): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const origin = await getOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/confirm?next=/nova-senha`,
  });
  if (error?.code?.startsWith("over_")) return { ok: false, error: authErrorMessage(error) };

  // Sempre a mesma resposta, exista ou não a conta (evita enumeração de e-mails).
  return {
    ok: true,
    message: "Se houver uma conta com este e-mail, você receberá um link para criar uma nova senha.",
  };
}

export async function updatePasswordAction(input: NewPasswordInput): Promise<ActionResult> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "Sua sessão expirou. Solicite um novo link." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: authErrorMessage(error) };

  return { ok: true, message: "Senha atualizada com sucesso." };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
