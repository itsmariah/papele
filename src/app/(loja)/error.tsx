"use client"; // Error boundaries precisam ser Client Components.

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/catalog/empty-state";
import { Button } from "@/components/ui/button";

export default function StoreError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12">
      <EmptyState
        icon={TriangleAlert}
        title="Não foi possível carregar esta página"
        description="Pode ser uma instabilidade passageira. Tente de novo em instantes."
      >
        <Button onClick={() => retry()}>Tentar novamente</Button>
      </EmptyState>
    </div>
  );
}
