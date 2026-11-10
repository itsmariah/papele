"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { applyServerErrors, FormAlert, TextField } from "@/components/forms/form-fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { signInSchema, type SignInInput } from "@/lib/validation/auth";
import { signInAction } from "../actions";

const NOTICES: Record<string, string> = {
  "link-invalido":
    "O link é inválido ou expirou. Se você estava confirmando seu e-mail, tente entrar — ele pode já ter sido confirmado.",
};

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? undefined;
  const notice = NOTICES[params.get("aviso") ?? ""];

  const form = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setFormError(null);
      const result = await signInAction(values, next);
      if (!result.ok) {
        setFormError(result.error);
        applyServerErrors(form, result);
      }
    }),
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          {notice && (
            <Alert>
              <Info />
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          )}
          <FormAlert message={formError} />
          <TextField name="email" label="E-mail" type="email" autoComplete="email" placeholder="voce@email.com" />
          <TextField name="password" label="Senha" type="password" autoComplete="current-password" placeholder="Sua senha" />
          <Link href="/recuperar-senha" className="-mt-2 text-sm text-primary hover:underline">
            Esqueci minha senha
          </Link>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Entrando…" : "Entrar"}
          </Button>
        </FieldGroup>
      </form>
    </FormProvider>
  );
}
