import type { Metadata } from "next";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignUpPage() {
  return (
    <div className="rounded-xl border p-6">
      <h1 className="font-heading text-2xl font-semibold">Criar conta</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Formulário de cadastro (nome, e-mail, WhatsApp, senha e endereço) — Fase 4.
      </p>
    </div>
  );
}
