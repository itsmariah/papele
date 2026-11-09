import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/roles";

export const metadata: Metadata = { title: "Painel" };

export default async function AdminPage() {
  const { role } = await requireStaff("operator");

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12">
      <h1 className="font-heading text-3xl font-semibold">Painel administrativo</h1>
      <p className="mt-2 text-muted-foreground">
        Você está acessando como <strong>{ROLE_LABELS[role]}</strong>. Módulos chegam na Fase 7.
      </p>
    </main>
  );
}
