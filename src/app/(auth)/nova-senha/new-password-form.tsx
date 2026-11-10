"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import { applyServerErrors, FormAlert, TextField } from "@/components/forms/form-fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { newPasswordSchema, type NewPasswordInput } from "@/lib/validation/auth";
import { updatePasswordAction } from "../actions";

export function NewPasswordForm() {
  const form = useForm<NewPasswordInput>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setFormError(null);
      const result = await updatePasswordAction(values);
      if (!result.ok) {
        setFormError(result.error);
        applyServerErrors(form, result);
        return;
      }
      setDone(true);
    }),
  );

  if (done) {
    return (
      <FieldGroup>
        <Alert>
          <CheckCircle2 />
          <AlertDescription>Senha atualizada com sucesso.</AlertDescription>
        </Alert>
        <Button size="lg" nativeButton={false} render={<Link href="/conta" />}>
          Ir para minha conta
        </Button>
      </FieldGroup>
    );
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert message={formError} />
          <TextField name="password" label="Nova senha" type="password" autoComplete="new-password" />
          <TextField name="confirmPassword" label="Confirme a nova senha" type="password" autoComplete="new-password" />
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Salvando…" : "Salvar nova senha"}
          </Button>
        </FieldGroup>
      </form>
    </FormProvider>
  );
}
