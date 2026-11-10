"use client";

import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { AddressFields } from "@/components/address/address-fields";
import { applyServerErrors, FormAlert, TextField } from "@/components/forms/form-fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { formatPhone } from "@/lib/format";
import { emptyAddress } from "@/lib/validation/address";
import { signUpSchema, type SignUpInput } from "@/lib/validation/auth";
import { signUpAction } from "../actions";

export function SignUpForm() {
  const next = useSearchParams().get("next") ?? undefined;
  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      address: emptyAddress,
    },
  });
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setFormError(null);
      const result = await signUpAction(values, next);
      if (!result.ok) {
        setFormError(result.error);
        applyServerErrors(form, result);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setSuccess(result.message ?? "Conta criada.");
    }),
  );

  if (success) {
    return (
      <Alert>
        <MailCheck />
        <AlertTitle>Confira seu e-mail</AlertTitle>
        <AlertDescription>{success}</AlertDescription>
      </Alert>
    );
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert message={formError} />

          <FieldSet>
            <FieldLegend>Seus dados</FieldLegend>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                name="fullName"
                label="Nome completo"
                autoComplete="name"
                placeholder="Maria da Silva"
                className="sm:col-span-2"
              />
              <TextField name="email" label="E-mail" type="email" autoComplete="email" placeholder="voce@email.com" />
              <TextField
                name="phone"
                label="WhatsApp"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="(83) 99999-8888"
                mask={formatPhone}
                maxLength={15}
              />
              <TextField
                name="password"
                label="Senha"
                type="password"
                autoComplete="new-password"
                placeholder="Mínimo de 8 caracteres"
              />
              <TextField
                name="confirmPassword"
                label="Confirme a senha"
                type="password"
                autoComplete="new-password"
                placeholder="Repita a senha"
              />
            </div>
          </FieldSet>

          <FieldSet>
            <FieldLegend>Endereço</FieldLegend>
            <AddressFields prefix="address." />
          </FieldSet>

          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Criando conta…" : "Criar conta"}
          </Button>
        </FieldGroup>
      </form>
    </FormProvider>
  );
}
