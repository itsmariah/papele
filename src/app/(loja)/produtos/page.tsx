import type { Metadata } from "next";

export const metadata: Metadata = { title: "Produtos" };

export default function ProductsPage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-heading text-3xl font-semibold">Produtos</h1>
      <p className="mt-2 text-muted-foreground">O catálogo será implementado na Fase 3.</p>
    </section>
  );
}
