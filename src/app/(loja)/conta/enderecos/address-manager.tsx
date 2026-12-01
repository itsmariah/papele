"use client";

import { useState, useTransition } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { AddressFields } from "@/components/address/address-fields";
import { applyServerErrors, FormAlert } from "@/components/forms/form-fields";
import { useConfirm } from "@/components/feedback/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { formatCep } from "@/lib/format";
import { addressSchema, emptyAddress, type AddressInput } from "@/lib/validation/address";
import { deleteAddressAction, saveAddressAction, setDefaultAddressAction } from "../actions";

type SavedAddress = AddressInput & { id: string; is_default: boolean };

export function AddressManager({ addresses }: { addresses: SavedAddress[] }) {
  // null = nenhum formulário aberto; "new" = novo endereço; id = editando.
  const [editing, setEditing] = useState<string | null>(addresses.length ? null : "new");
  const [pending, startTransition] = useTransition();
  const confirm = useConfirm();
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const result = await fn();
      if (!result.ok) setError(result.error ?? "Erro inesperado.");
    });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-heading text-xl font-semibold">Endereços</h2>
        {editing === null && (
          <Button onClick={() => setEditing("new")}>
            <Plus /> Novo endereço
          </Button>
        )}
      </div>

      <FormAlert message={error} />

      {editing === "new" && (
        <AddressFormCard title="Novo endereço" onDone={() => setEditing(null)} canCancel={addresses.length > 0} />
      )}

      {addresses.length === 0 && editing !== "new" && (
        <p className="text-muted-foreground">Você ainda não tem endereços salvos.</p>
      )}

      {addresses.map((address) =>
        editing === address.id ? (
          <AddressFormCard
            key={address.id}
            title="Editar endereço"
            id={address.id}
            defaultValues={{ ...address, cep: formatCep(address.cep) }}
            onDone={() => setEditing(null)}
            canCancel
          />
        ) : (
          <Card key={address.id} size="sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="size-4 text-primary" />
                {address.label}
                {address.is_default && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
                    Padrão
                  </span>
                )}
              </CardTitle>
              <CardDescription>
                {address.street}, {address.number} — {address.complement}
                <br />
                {address.neighborhood}, {address.city}/{address.state} · CEP {formatCep(address.cep)}
                <br />
                Referência: {address.reference}
              </CardDescription>
              <CardAction className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Editar endereço"
                  disabled={pending}
                  onClick={() => setEditing(address.id)}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Excluir endereço"
                  disabled={pending}
                  onClick={async () => {
                    const ok = await confirm({ title: "Excluir este endereço?", confirmLabel: "Excluir", tone: "destructive" });
                    if (ok) run(() => deleteAddressAction(address.id));
                  }}
                >
                  <Trash2 />
                </Button>
              </CardAction>
            </CardHeader>
            {!address.is_default && (
              <CardContent>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() => run(() => setDefaultAddressAction(address.id))}
                >
                  <Star /> Usar como padrão
                </Button>
              </CardContent>
            )}
          </Card>
        ),
      )}
    </div>
  );
}

function AddressFormCard({
  title,
  id,
  defaultValues = emptyAddress,
  onDone,
  canCancel,
}: {
  title: string;
  id?: string;
  defaultValues?: AddressInput;
  onDone: () => void;
  canCancel: boolean;
}) {
  const form = useForm<AddressInput>({ resolver: zodResolver(addressSchema), defaultValues });
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setFormError(null);
      const result = await saveAddressAction(values, id);
      if (!result.ok) {
        setFormError(result.error);
        applyServerErrors(form, result);
        return;
      }
      onDone();
    }),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <FormProvider {...form}>
          <form onSubmit={onSubmit} noValidate>
            <FieldGroup>
              <FormAlert message={formError} />
              <AddressFields showLabel />
              <div className="flex gap-2">
                <Button type="submit" disabled={pending}>
                  {pending ? "Salvando…" : "Salvar endereço"}
                </Button>
                {canCancel && (
                  <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
                    Cancelar
                  </Button>
                )}
              </div>
            </FieldGroup>
          </form>
        </FormProvider>
      </CardContent>
    </Card>
  );
}
