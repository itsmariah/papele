"use client";

import { useState, useTransition } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { applyServerErrors, FormAlert, TextField } from "@/components/forms/form-fields";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatPhone } from "@/lib/format";
import { profileSchema, type ProfileInput } from "@/lib/validation/auth";
import { updateProfileAction } from "./actions";

export function ProfileForm({ email, defaultValues }: { email: string; defaultValues: ProfileInput }) {
  const form = useForm<ProfileInput>({ resolver: zodResolver(profileSchema), defaultValues });
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setFormError(null);
      setSaved(false);
      const result = await updateProfileAction(values);
      if (!result.ok) {
        setFormError(result.error);
        applyServerErrors(form, result);
        return;
      }
      form.reset(values);
      setSaved(true);
    }),
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <FormAlert message={formError} />
          <TextField name="fullName" label="Nome completo" autoComplete="name" />
          <Field>
            <FieldLabel htmlFor="email">E-mail</FieldLabel>
            <Input id="email" value={email} disabled readOnly />
            <FieldDescription>Para trocar o e-mail, fale com a loja.</FieldDescription>
          </Field>
          <TextField
            name="phone"
            label="WhatsApp"
            type="tel"
            inputMode="numeric"
            mask={formatPhone}
            maxLength={15}
          />
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={pending || !form.formState.isDirty}>
              {pending ? "Salvando…" : "Salvar"}
            </Button>
            {saved && <span className="text-sm text-muted-foreground" role="status">Dados atualizados.</span>}
          </div>
        </FieldGroup>
      </form>
    </FormProvider>
  );
}
