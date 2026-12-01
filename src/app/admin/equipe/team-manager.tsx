"use client";

import { useId, useState, useTransition } from "react";
import { Trash2, UserPlus } from "lucide-react";
import { FormAlert } from "@/components/forms/form-fields";
import { useConfirm } from "@/components/feedback/confirm-dialog";
import { notify } from "@/components/feedback/toaster";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS, STORE_ROLES, type StoreRole } from "@/lib/auth/roles";
import { STAFF_COLORS } from "@/lib/staff-colors";
import { cn } from "@/lib/utils";
import { removeMemberAction, saveMemberAction } from "./actions";

export type TeamMember = {
  userId: string;
  name: string;
  email: string;
  role: StoreRole;
  active: boolean;
  isMe: boolean;
  /** Índice em STAFF_COLORS (mesma cor da escala de folgas). */
  color: number;
};

const ROLE_HELP: Record<StoreRole, string> = {
  operator: "Atende pedidos e consulta catálogo e clientes.",
  manager: "Tudo do atendente + produtos, categorias, estoque e frete.",
  owner: "Acesso total, inclusive equipe, relatórios financeiros e configurações.",
  developer: "Acesso técnico temporário (nível de proprietário) durante o desenvolvimento.",
};

const selectClass =
  "h-9 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60";

export function AddMemberForm() {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StoreRole>("operator");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const emailId = useId();
  const roleId = useId();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      setError(null);
      const result = await saveMemberAction({ email, role, active: true });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setEmail("");
      setRole("operator");
      notify(`Acesso de ${ROLE_LABELS[role]} liberado.`, { description: email.trim() });
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <FormAlert message={error} />
      <div className="flex flex-wrap items-end gap-3">
        <label htmlFor={emailId} className="flex min-w-60 flex-1 flex-col gap-1 text-sm">
          <span className="font-medium">E-mail da conta</span>
          <input
            id={emailId}
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="pessoa@exemplo.com"
            className={cn(selectClass, "w-full")}
          />
        </label>
        <label htmlFor={roleId} className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Papel</span>
          <select id={roleId} value={role} onChange={(e) => setRole(e.target.value as StoreRole)} className={selectClass}>
            {STORE_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" disabled={pending || !email.trim()}>
          <UserPlus /> {pending ? "Adicionando…" : "Adicionar"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{ROLE_HELP[role]} A pessoa precisa já ter criado a conta na loja.</p>
    </form>
  );
}

export function MemberRow({ member }: { member: TeamMember }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const roleId = useId();
  const confirm = useConfirm();
  const who = member.name || member.email;

  const save = (role: StoreRole, active: boolean) =>
    startTransition(async () => {
      setError(null);
      const result = await saveMemberAction({ email: member.email, role, active });
      if (!result.ok) setError(result.error);
      else if (active !== member.active) notify(active ? `${who} foi reativado(a).` : `${who} foi desativado(a).`);
      else notify(`${who} agora é ${ROLE_LABELS[role]}.`);
    });

  const remove = async () => {
    const ok = await confirm({
      title: `Remover ${who} da equipe?`,
      description: "A pessoa perde o acesso ao painel e sai da escala de folgas. A conta de cliente continua existindo.",
      confirmLabel: "Remover",
      tone: "destructive",
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await removeMemberAction(member.userId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // Desfazer devolve o acesso com o mesmo papel (as folgas marcadas não voltam).
      const { email, role, active } = member;
      notify(`${who} saiu da equipe.`, {
        undo: async () => {
          const again = await saveMemberAction({ email, role, active });
          if (again.ok) notify(`${who} voltou para a equipe.`);
          else notify(again.error, { tone: "error" });
        },
      });
    });
  };

  return (
    <li className={cn("flex flex-col gap-2 px-4 py-3", !member.active && "bg-muted/40")}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            <span
              className={cn(
                "inline-block rounded-full border px-2.5 py-0.5",
                STAFF_COLORS[member.color].className,
                !member.active && "opacity-60",
              )}
            >
              {member.name || "Sem nome"}
            </span>
            {member.isMe && <span className="ml-2 text-xs text-muted-foreground">(você)</span>}
            {!member.active && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">inativo</span>}
          </p>
          <p className="truncate text-sm text-muted-foreground">{member.email}</p>
        </div>

        {member.isMe ? (
          <span className="text-sm font-medium">{ROLE_LABELS[member.role]}</span>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={roleId} className="sr-only">
              Papel de {member.name || member.email}
            </label>
            <select
              id={roleId}
              value={member.role}
              disabled={pending}
              onChange={(e) => save(e.target.value as StoreRole, member.active)}
              className={selectClass}
            >
              {STORE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            <Button variant="outline" size="sm" disabled={pending} onClick={() => save(member.role, !member.active)}>
              {member.active ? "Desativar" : "Reativar"}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive"
              aria-label={`Remover ${member.name || member.email} da equipe`}
              disabled={pending}
              onClick={remove}
            >
              <Trash2 />
            </Button>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  );
}
