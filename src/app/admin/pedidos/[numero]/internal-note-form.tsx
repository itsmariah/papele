"use client";

import { useState, useTransition } from "react";
import { FormAlert } from "@/components/forms/form-fields";
import { Button } from "@/components/ui/button";
import { addOrderNoteAction } from "../actions";

export function InternalNoteForm({ orderId }: { orderId: string }) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      setError(null);
      const result = await addOrderNoteAction(orderId, body);
      if (result.ok) setBody("");
      else setError(result.error);
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <FormAlert message={error} />
      <label htmlFor="internal-note" className="sr-only">
        Nova observação interna
      </label>
      <textarea
        id="internal-note"
        value={body}
        maxLength={1000}
        rows={2}
        placeholder="Ex.: cliente pagou via Pix; entregar após 17h"
        onChange={(e) => setBody(e.target.value)}
        className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <Button type="submit" variant="outline" size="sm" className="self-end" disabled={pending || !body.trim()}>
        {pending ? "Salvando…" : "Adicionar observação"}
      </Button>
    </form>
  );
}
