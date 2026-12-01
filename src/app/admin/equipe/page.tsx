import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/session";
import { staffColorMap } from "@/lib/staff-colors";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { AddMemberForm, MemberRow } from "./team-manager";

export const metadata: Metadata = { title: "Equipe" };

export default async function TeamPage() {
  const { user } = await requirePermission("team.manage");
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { data, error } = await supabase.rpc("staff_team", { p_store_id: store.id });
  if (error) console.error("staff_team", error);
  // Mesma cor da pessoa na escala de folgas.
  const colors = staffColorMap((data ?? []).map((m) => ({ userId: m.user_id, createdAt: m.created_at })));

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Equipe</h1>
        <p className="text-sm text-muted-foreground">
          Quem pode acessar o painel e o que cada um pode fazer. Toda mudança fica registrada.
        </p>
      </div>

      <section className="rounded-xl border bg-background p-4" aria-labelledby="adicionar-membro">
        <h2 id="adicionar-membro" className="mb-3 font-medium">
          Adicionar pessoa
        </h2>
        <AddMemberForm />
      </section>

      <section className="rounded-xl border bg-background" aria-labelledby="membros">
        <h2 id="membros" className="border-b px-4 py-3 font-medium">
          Membros ({data?.length ?? 0})
        </h2>
        <ul className="divide-y">
          {(data ?? []).map((m) => (
            <MemberRow
              key={m.user_id}
              member={{
                userId: m.user_id,
                name: m.full_name,
                email: m.email,
                role: m.role,
                active: m.active,
                isMe: m.user_id === user.id,
                color: colors[m.user_id] ?? 0,
              }}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}
