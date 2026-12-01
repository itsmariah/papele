"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, ChevronRight, MessageCircle } from "lucide-react";
import { notify } from "@/components/feedback/toaster";
import { Button, buttonVariants } from "@/components/ui/button";
import type { FulfillmentMethod, OrderStatus } from "@/lib/orders/labels";
import { nextSteps } from "@/lib/orders/steps";
import { cn } from "@/lib/utils";
import { advanceOrderAction, confirmOrderAction } from "./actions";

/**
 * Ação principal do pedido direto na lista (confirmar ou avançar para o próximo
 * passo) + atalho do WhatsApp. Cancelar continua só no detalhe, com motivo.
 */
export function OrderQuickActions({
  orderId,
  number,
  status,
  fulfillment,
  whatsAppHref,
  canUpdate,
}: {
  orderId: string;
  number: number;
  status: OrderStatus;
  fulfillment: FulfillmentMethod;
  whatsAppHref: string | null;
  canUpdate: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const step = nextSteps(status, fulfillment).at(-1);
  const action =
    !canUpdate
      ? null
      : status === "awaiting_confirmation"
        ? { label: "Confirmar", done: "confirmado", icon: Check, run: () => confirmOrderAction(orderId) }
        : step
          ? { label: step.label, done: `→ ${step.label.toLowerCase()}`, icon: ChevronRight, run: () => advanceOrderAction(orderId, step.status) }
          : null;

  const run = () =>
    action &&
    startTransition(async () => {
      setError(null);
      const result = await action.run();
      if (!result.ok) setError(result.error);
      else notify(`Pedido #${number} ${action.done}.`);
    });

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center justify-end gap-1.5">
        {whatsAppHref && (
          <a
            href={whatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Conversar no WhatsApp sobre o pedido #${number}`}
            title="WhatsApp do cliente"
            className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "text-emerald-700 dark:text-emerald-400")}
          >
            <MessageCircle />
          </a>
        )}
        {action && (
          <Button
            size="sm"
            variant={status === "awaiting_confirmation" ? "default" : "outline"}
            disabled={pending}
            onClick={run}
            aria-label={`${action.label}: pedido #${number}`}
            className="whitespace-nowrap"
          >
            <action.icon /> {pending ? "Salvando…" : action.label}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="max-w-56 text-right text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * "aguardando há 14 min" para pedidos ainda não confirmados, atualizado a cada 30 s.
 * Fica vermelho quando a reserva de estoque já venceu.
 */
export function WaitingSince({ createdAt, reservedUntil }: { createdAt: string; reservedUntil: string | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  if (now === null) return null;

  const minutes = Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 60_000));
  const expired = reservedUntil !== null && new Date(reservedUntil).getTime() <= now;
  return (
    <span
      className={cn(
        "mt-0.5 block text-xs font-medium",
        expired ? "text-destructive" : "text-amber-700 dark:text-amber-400",
      )}
    >
      aguardando há {formatWait(minutes)}
      {expired && " · reserva vencida"}
    </span>
  );
}

function formatWait(minutes: number) {
  if (minutes < 1) return "menos de 1 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "dia" : "dias"}`;
}
