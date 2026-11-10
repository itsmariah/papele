"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { QuantityStepper } from "@/components/cart/quantity-stepper";
import { Button } from "@/components/ui/button";
import { fixCartAction, removeFromCartAction, setCartQuantityAction } from "./actions";

export function CartItemControls({
  productId,
  quantity,
  max,
  name,
  canChange,
}: {
  productId: string;
  quantity: number;
  max: number;
  name: string;
  canChange: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const run = (action: () => ReturnType<typeof setCartQuantityAction>) =>
    startTransition(async () => {
      const result = await action();
      setMessage(result.ok ? (result.message ?? null) : result.error);
    });

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-2">
        {canChange && (
          <QuantityStepper
            value={quantity}
            max={max}
            disabled={pending}
            label={`Quantidade de ${name}`}
            onChange={(value) => run(() => setCartQuantityAction(productId, value))}
          />
        )}
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={`Remover ${name} do carrinho`}
          disabled={pending}
          onClick={() => run(() => removeFromCartAction(productId))}
        >
          <Trash2 />
        </Button>
      </div>
      {message && (
        <p role="status" className="text-xs text-muted-foreground">
          {message}
        </p>
      )}
    </div>
  );
}

export function FixCartButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button variant="outline" size="sm" disabled={pending} onClick={() => startTransition(async () => void (await fixCartAction()))}>
      {pending ? "Ajustando…" : "Ajustar carrinho ao estoque"}
    </Button>
  );
}
