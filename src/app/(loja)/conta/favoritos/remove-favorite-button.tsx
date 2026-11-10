"use client";

import { useTransition } from "react";
import { HeartOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { removeFavoriteAction } from "../actions";

export function RemoveFavoriteButton({ productId }: { productId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Remover dos favoritos"
      disabled={pending}
      onClick={() => startTransition(async () => void (await removeFavoriteAction(productId)))}
    >
      <HeartOff />
    </Button>
  );
}
