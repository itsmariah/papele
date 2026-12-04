"use client";

import { useState, useTransition } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { notify } from "@/components/feedback/toaster";
import { applyServerErrors, FormAlert, TextField } from "@/components/forms/form-fields";
import { Button } from "@/components/ui/button";
import { formatPhone } from "@/lib/format";
import { storeContactSchema, type StoreContactInput } from "@/lib/validation/store";
import { saveStoreContactAction } from "./actions";

export function StoreContactForm({ defaultValues }: { defaultValues: StoreContactInput }) {
  const form = useForm<StoreContactInput>({ resolver: zodResolver(storeContactSchema), defaultValues });
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setFormError(null);
      const result = await saveStoreContactAction(values);
      if (!result.ok) {
        setFormError(result.error);
        applyServerErrors(form, result);
        return;
      }
      form.reset(values);
      notify(result.message ?? "Contato salvo.");
    }),
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormAlert message={formError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            name="whatsapp"
            label="WhatsApp"
            description="Para onde vão os pedidos e o botão do WhatsApp da loja."
            type="tel"
            inputMode="numeric"
            placeholder="(83) 99999-9999"
            mask={formatPhone}
            maxLength={15}
          />
          <TextField
            name="phone"
            label="Telefone fixo (opcional)"
            type="tel"
            inputMode="numeric"
            placeholder="(83) 3222-1234"
            mask={formatPhone}
            maxLength={15}
          />
          <TextField
            name="email"
            label="E-mail (opcional)"
            type="email"
            autoComplete="off"
            placeholder="contato@papele.com.br"
          />
          <TextField
            name="instagram"
            label="Instagram (opcional)"
            description="O @ do perfil ou o link completo."
            autoComplete="off"
            placeholder="@papele"
          />
        </div>
        <div>
          <Button type="submit" disabled={pending || !form.formState.isDirty}>
            {pending ? "Salvando…" : "Salvar contato"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
