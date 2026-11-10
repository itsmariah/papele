import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/catalog/empty-state";
import { Button } from "@/components/ui/button";

export default function ProductNotFound() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12">
      <EmptyState
        icon={SearchX}
        title="Produto não encontrado"
        description="Ele pode ter saído do catálogo ou o endereço está incorreto."
      >
        <Button nativeButton={false} render={<Link href="/produtos" />}>
          Ver produtos
        </Button>
      </EmptyState>
    </div>
  );
}
