"use client";

import { useId, useState, useTransition } from "react";
import { FormAlert } from "@/components/forms/form-fields";
import { notify } from "@/components/feedback/toaster";
import { Button } from "@/components/ui/button";
import { saveStoreAddressAction } from "./actions";

export function StoreAddressForm({ initialAddress, maxLength }: { initialAddress: string; maxLength: number }) {
  const [address, setAddress] = useState(initialAddress);
  const [saved, setSaved] = useState(initialAddress);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const id = useId();

  const dirty = address.trim() !== saved.trim();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      setError(null);
      const result = await saveStoreAddressAction(address);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(address.trim());
      setAddress(address.trim());
      notify(result.message ?? "Endereço salvo.");
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <FormAlert message={error} />
      <label htmlFor={id} className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Endereço para retirada</span>
        <textarea
          id={id}
          value={address}
          onChange={(e) => {
            setAddress(e.target.value.slice(0, maxLength));
          }}
          rows={3}
          maxLength={maxLength}
          aria-describedby={`${id}-desc`}
          placeholder="Ex.: Rua das Papoulas, 123 — Centro, João Pessoa/PB"
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <span id={`${id}-desc`} className="text-xs text-muted-foreground">
          Aparece no rodapé da loja e para o cliente que escolhe “Retirar na loja”. {address.length}/{maxLength}
        </span>
      </label>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || !dirty || !address.trim()}>
          {pending ? "Salvando…" : "Salvar endereço"}
        </Button>
      </div>
    </form>
  );
}
