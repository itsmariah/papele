"use client";

import { useState, useTransition } from "react";
import { Ban, Check, ChevronRight } from "lucide-react";
import { FormAlert } from "@/components/forms/form-fields";
import { Button } from "@/components/ui/button";
import type { FulfillmentMethod, OrderStatus } from "@/lib/orders/labels";
import { advanceOrderAction, cancelOrderAction, confirmOrderAction } from "../actions";

type Step = { status: "preparing" | "ready_for_pickup" | "out_for_delivery" | "completed"; label: string };

/** Próximos passos permitidos (espelha public.advance_order; o banco é quem valida). */
function nextSteps(status: OrderStatus, fulfillment: FulfillmentMethod): Step[] {
  const handoff: Step =
    fulfillment === "pickup"
      ? { status: "ready_for_pickup", label: "Pronto para retirada" }
      : { status: "out_for_delivery", label: "Saiu para entrega" };
  switch (status) {
    case "confirmed":
      return [{ status: "preparing", label: "Em preparo" }, handoff];
    case "preparing":
      return [handoff];
    case "ready_for_pickup":
    case "out_for_delivery":
      return [{ status: "completed", label: "Concluir pedido" }];
    default:
      return [];
  }
}

export function OrderActions({
  orderId,
  status,
  fulfillment,
}: {
  orderId: string;
  status: OrderStatus;
  fulfillment: FulfillmentMethod;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [note, setNote] = useState("");

  if (status === "completed" || status === "cancelled") return null;

  const run = (action: () => ReturnType<typeof confirmOrderAction>) =>
    startTransition(async () => {
      setError(null);
      const result = await action();
      if (!result.ok) setError(result.error);
      else setCancelling(false);
    });

  const steps = nextSteps(status, fulfillment);

  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-background p-4">
      <h2 className="font-medium">Ações</h2>
      <FormAlert message={error} />
      <div className="flex flex-wrap gap-2">
        {status === "awaiting_confirmation" && (
          <Button disabled={pending} onClick={() => run(() => confirmOrderAction(orderId))}>
            <Check /> Confirmar pedido
          </Button>
        )}
        {steps.map((step, i) => (
          <Button
            key={step.status}
            variant={i === steps.length - 1 ? "default" : "outline"}
            disabled={pending}
            onClick={() => run(() => advanceOrderAction(orderId, step.status))}
          >
            <ChevronRight /> {step.label}
          </Button>
        ))}
        {!cancelling && (
          <Button variant="ghost" className="text-destructive" disabled={pending} onClick={() => setCancelling(true)}>
            <Ban /> Cancelar pedido
          </Button>
        )}
      </div>
      {status === "awaiting_confirmation" && (
        <p className="text-xs text-muted-foreground">
          Confirmar dá baixa no estoque. Confirme depois de combinar pagamento e entrega com o cliente.
        </p>
      )}

      {cancelling && (
        <div className="flex flex-col gap-2 rounded-lg border border-destructive/40 p-3">
          <label htmlFor="cancel-note" className="text-sm font-medium">
            Motivo do cancelamento <span className="font-normal text-muted-foreground">(opcional, fica no histórico)</span>
          </label>
          <textarea
            id="cancel-note"
            value={note}
            maxLength={300}
            rows={2}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <p className="text-xs text-muted-foreground">
            {status === "awaiting_confirmation"
              ? "A reserva de estoque será liberada."
              : "As unidades voltam para o estoque."}
          </p>
          <div className="flex gap-2">
            <Button variant="destructive" disabled={pending} onClick={() => run(() => cancelOrderAction(orderId, note))}>
              {pending ? "Cancelando…" : "Confirmar cancelamento"}
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => setCancelling(false)}>
              Voltar
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
