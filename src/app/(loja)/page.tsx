import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
      <p className="text-sm font-semibold uppercase tracking-wide text-primary">Papelaria</p>
      <h1 className="mt-2 max-w-2xl font-heading text-4xl font-semibold sm:text-5xl">
        Tudo para estudar, trabalhar e presentear.
      </h1>
      <p className="mt-4 max-w-xl text-lg text-muted-foreground">
        Monte seu pedido online e finalize pelo WhatsApp. Entrega no seu bairro ou retirada na loja.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button size="lg" nativeButton={false} render={<Link href="/produtos" />}>
          Ver produtos
        </Button>
      </div>
      {/* Fase 3: destaques, categorias, promoções e produtos selecionados (spec §3.1). */}
    </section>
  );
}
