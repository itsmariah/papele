"use client";

import { useId, useState, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { FormAlert } from "@/components/forms/form-fields";
import { notify } from "@/components/feedback/toaster";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { adjustStockAction } from "../actions";

type Mode = "in" | "out";

/** Formulário compacto: escolhe entrada/saída, quantidade e motivo. */
export function StockAdjustForm({ productId, productName, compact }: { productId: string; productName: string; compact?: boolean }) {
  const [mode, setMode] = useState<Mode>("in");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const qtyId = useId();
  const noteId = useId();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number.parseInt(quantity, 10);
    if (!Number.isFinite(n) || n <= 0) {
      setError("Informe uma quantidade maior que zero.");
      return;
    }
    startTransition(async () => {
      setError(null);
      const delta = mode === "in" ? n : -n;
      const result = await adjustStockAction(productId, { delta, note });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setQuantity("");
      setNote("");
      // Desfazer = ajuste contrário, registrado no histórico com o motivo.
      notify(`${productName}: ${delta > 0 ? "+" : "−"}${n} un.`, {
        description: result.message ?? "Estoque atualizado.",
        undo: async () => {
          const back = await adjustStockAction(productId, { delta: -delta, note: "Desfeito pelo painel" });
          if (back.ok) notify(`${productName}: ajuste desfeito.`);
          else notify(back.error, { tone: "error" });
        },
      });
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" aria-label={`Ajustar estoque de ${productName}`}>
      <FormAlert message={error} />
      <div className={cn("flex flex-wrap items-end gap-2", compact && "flex-nowrap")}>
        <fieldset className="inline-flex rounded-lg border p-0.5">
          <legend className="sr-only">Tipo de ajuste</legend>
          {(["in", "out"] as const).map((m) => (
            <label
              key={m}
              className={cn(
                "inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2.5 text-sm font-medium has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                mode === m ? (m === "in" ? "bg-emerald-600 text-white" : "bg-destructive text-white") : "text-muted-foreground",
              )}
            >
              <input
                type="radio"
                name={`mode-${productId}`}
                value={m}
                checked={mode === m}
                onChange={() => setMode(m)}
                className="sr-only"
              />
              {m === "in" ? <Plus className="size-3.5" aria-hidden /> : <Minus className="size-3.5" aria-hidden />}
              {m === "in" ? "Entrada" : "Saída"}
            </label>
          ))}
        </fieldset>
        <label htmlFor={qtyId} className="sr-only">
          Quantidade
        </label>
        <input
          id={qtyId}
          type="number"
          inputMode="numeric"
          min={1}
          max={100000}
          placeholder="Qtd."
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="h-9 w-20 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        {!compact && (
          <>
            <label htmlFor={noteId} className="sr-only">
              Motivo
            </label>
            <input
              id={noteId}
              placeholder="Motivo (ex.: chegada do fornecedor, avaria, contagem)"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-9 min-w-48 flex-1 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </>
        )}
        <Button type="submit" size="sm" className="h-9" disabled={pending}>
          {pending ? "Salvando…" : "Ajustar"}
        </Button>
      </div>
    </form>
  );
}
