"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { QuantityStepper } from "@/components/cart/quantity-stepper";
import { Button } from "@/components/ui/button";
import { addToCartAction } from "@/app/(loja)/carrinho/actions";

export function AddToCart({ productId, soldOut }: { productId: string; soldOut: boolean }) {
  const [quantity, setQuantity] = useState(1);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (soldOut) {
    return (
      <Button size="lg" disabled>
        Esgotado
      </Button>
    );
  }

  const add = () =>
    startTransition(async () => {
      setFeedback(null);
      const result = await addToCartAction(productId, quantity);
      setFeedback(result.ok ? { ok: true, text: result.message ?? "Adicionado." } : { ok: false, text: result.error });
      if (result.ok) setQuantity(1);
    });

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper value={quantity} onChange={setQuantity} disabled={pending} label="Quantidade" />
        <Button size="lg" className="h-10" onClick={add} disabled={pending}>
          <ShoppingCart /> {pending ? "Adicionando…" : "Adicionar ao carrinho"}
        </Button>
      </div>
      {feedback && (
        <p role={feedback.ok ? "status" : "alert"} className={feedback.ok ? "text-sm" : "text-sm text-destructive"}>
          {feedback.text}{" "}
          {feedback.ok && (
            <Link href="/carrinho" className="font-medium text-primary underline-offset-4 hover:underline">
              Ver carrinho
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
