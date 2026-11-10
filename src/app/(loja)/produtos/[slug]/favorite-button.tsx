"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { setFavoriteAction } from "../actions";

type Props = { productId: string; initialFavorite: boolean; loginHref: string | null };

export function FavoriteButton({ productId, initialFavorite, loginHref }: Props) {
  const [favorite, setFavorite] = useState(initialFavorite);
  const [optimistic, setOptimistic] = useOptimistic(favorite);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Visitante: leva ao login e volta para este produto.
  if (loginHref) {
    return (
      <Button variant="outline" size="lg" nativeButton={false} render={<Link href={loginHref} />}>
        <Heart /> Favoritar
      </Button>
    );
  }

  const toggle = () => {
    const next = !optimistic;
    setError(null);
    startTransition(async () => {
      setOptimistic(next);
      const result = await setFavoriteAction(productId, next);
      if (result.ok) setFavorite(next);
      else setError(result.error);
    });
  };

  return (
    <div className="flex flex-col gap-1">
      <Button variant="outline" size="lg" aria-pressed={optimistic} onClick={toggle}>
        <Heart className={cn(optimistic && "fill-primary text-primary")} />
        {optimistic ? "Favoritado" : "Favoritar"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
