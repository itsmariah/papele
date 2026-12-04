"use client";

import { useId, useState, useTransition } from "react";
import { FormAlert } from "@/components/forms/form-fields";
import { notify } from "@/components/feedback/toaster";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/actions";

/** Campo de texto livre da loja (endereço, horário) com botão próprio de salvar. */
export function StoreTextSettingForm({
  initialValue,
  maxLength,
  label,
  description,
  placeholder,
  submitLabel,
  rows = 3,
  action,
}: {
  initialValue: string;
  maxLength: number;
  label: string;
  description: string;
  placeholder: string;
  submitLabel: string;
  rows?: number;
  action: (value: string) => Promise<ActionResult>;
}) {
  const [value, setValue] = useState(initialValue);
  const [saved, setSaved] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const id = useId();

  const dirty = value.trim() !== saved.trim();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      setError(null);
      const result = await action(value);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(value.trim());
      setValue(value.trim());
      notify(result.message ?? "Salvo.");
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <FormAlert message={error} />
      <label htmlFor={id} className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{label}</span>
        <textarea
          id={id}
          value={value}
          onChange={(e) => {
            setValue(e.target.value.slice(0, maxLength));
          }}
          rows={rows}
          maxLength={maxLength}
          aria-describedby={`${id}-desc`}
          placeholder={placeholder}
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <span id={`${id}-desc`} className="text-xs text-muted-foreground">
          {description} {value.length}/{maxLength}
        </span>
      </label>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || !dirty || !value.trim()}>
          {pending ? "Salvando…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
