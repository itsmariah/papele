import type { Metadata } from "next";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <div className="rounded-xl border p-6">
      <h1 className="font-heading text-2xl font-semibold">Entrar</h1>
      <p className="mt-2 text-sm text-muted-foreground">Formulário de login — Fase 4.</p>
    </div>
  );
}
