"use client";

import { useId, useState, useTransition } from "react";
import { ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import { FormAlert } from "@/components/forms/form-fields";
import { useConfirm } from "@/components/feedback/confirm-dialog";
import { notify } from "@/components/feedback/toaster";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { slugify } from "@/lib/validation/catalog";
import { deleteCategoryAction, deleteSubcategoryAction, saveCategoryAction, saveSubcategoryAction } from "./actions";

export type AdminSubcategory = { id: string; name: string; slug: string; position: number; active: boolean; productCount: number };
export type AdminCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  position: number;
  active: boolean;
  productCount: number;
  subcategories: AdminSubcategory[];
};

const inputClass =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";

type Values = { name: string; slug: string; description: string; position: string; active: boolean };

/** Formulário de nome/endereço/ordem/ativo, usado para categoria e subcategoria. */
function EntryForm({
  initial,
  withDescription,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: Values;
  withDescription?: boolean;
  submitLabel: string;
  onSubmit: (v: Values) => Promise<ActionResult>;
  onCancel?: () => void;
}) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [pending, startTransition] = useTransition();
  const id = useId();
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      setError(null);
      setFieldErrors({});
      const result = await onSubmit(values);
      if (!result.ok) {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }
      if (!onCancel) setValues(initial); // formulário de "novo": limpa
      onCancel?.();
    });
  };

  const err = (k: string) => fieldErrors[k]?.[0];

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <FormAlert message={error} />
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_90px]">
        <label className="flex flex-col gap-1 text-sm" htmlFor={`${id}-name`}>
          <span className="font-medium">Nome</span>
          <input id={`${id}-name`} value={values.name} maxLength={80} aria-invalid={Boolean(err("name"))} onChange={(e) => set("name", e.target.value)} className={inputClass} />
          {err("name") && <span className="text-xs text-destructive">{err("name")}</span>}
        </label>
        <label className="flex flex-col gap-1 text-sm" htmlFor={`${id}-slug`}>
          <span className="font-medium">Endereço</span>
          <input
            id={`${id}-slug`}
            value={values.slug}
            maxLength={80}
            placeholder={slugify(values.name) || "gerado-pelo-nome"}
            aria-invalid={Boolean(err("slug"))}
            onChange={(e) => set("slug", e.target.value)}
            className={inputClass}
          />
          {err("slug") && <span className="text-xs text-destructive">{err("slug")}</span>}
        </label>
        <label className="flex flex-col gap-1 text-sm" htmlFor={`${id}-pos`}>
          <span className="font-medium">Ordem</span>
          <input id={`${id}-pos`} type="number" min={0} value={values.position} onChange={(e) => set("position", e.target.value)} className={inputClass} />
        </label>
      </div>
      {withDescription && (
        <label className="flex flex-col gap-1 text-sm" htmlFor={`${id}-desc`}>
          <span className="font-medium">Descrição <span className="font-normal text-muted-foreground">(opcional)</span></span>
          <input id={`${id}-desc`} value={values.description} maxLength={300} onChange={(e) => set("description", e.target.value)} className={inputClass} />
        </label>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={values.active} onChange={(e) => set("active", e.target.checked)} className="size-4 accent-[var(--primary)]" />
          Visível na loja
        </label>
        <div className="ml-auto flex gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={pending}>
              Cancelar
            </Button>
          )}
          <Button type="submit" size="sm" disabled={pending || !values.name.trim()}>
            {pending ? "Salvando…" : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}

const toInput = (v: Values) => ({ ...v, position: v.position || "0" });

export function NewCategoryForm() {
  return (
    <EntryForm
      initial={{ name: "", slug: "", description: "", position: "0", active: true }}
      withDescription
      submitLabel="Criar categoria"
      onSubmit={(v) => saveCategoryAction(toInput(v))}
    />
  );
}

export function CategoryCard({ category, canManage }: { category: AdminCategory; canManage: boolean }) {
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(category.subcategories.length > 0);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const panelId = useId();
  const confirm = useConfirm();

  const remove = async () => {
    const ok = await confirm({
      title: `Remover a categoria “${category.name}”?`,
      description: "Só dá para remover categorias sem produtos. Esta ação não pode ser desfeita.",
      confirmLabel: "Remover",
      tone: "destructive",
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await deleteCategoryAction(category.id);
      setError(result.ok ? null : result.error);
      if (result.ok) notify(`Categoria “${category.name}” removida.`);
    });
  };

  return (
    <li className={cn("rounded-xl border bg-background", !category.active && "opacity-75")}>
      <div className="flex flex-wrap items-center gap-3 p-4">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md text-left"
        >
          <ChevronDown className={cn("size-4 shrink-0 transition-transform", !open && "-rotate-90")} aria-hidden />
          <span className="min-w-0">
            <span className="font-heading text-lg font-semibold">{category.name}</span>
            <span className="block text-xs text-muted-foreground">
              /{category.slug} · {category.productCount} {category.productCount === 1 ? "produto" : "produtos"} ·{" "}
              {category.subcategories.length} {category.subcategories.length === 1 ? "subcategoria" : "subcategorias"}
              {!category.active && " · oculta na loja"}
            </span>
          </span>
        </button>
        {canManage && !editing && (
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" aria-label={`Editar ${category.name}`} onClick={() => setEditing(true)}>
              <Pencil />
            </Button>
            <Button variant="ghost" size="icon" className="text-destructive" aria-label={`Remover ${category.name}`} disabled={pending} onClick={remove}>
              <Trash2 />
            </Button>
          </div>
        )}
      </div>

      {error && (
        <div className="px-4 pb-3">
          <FormAlert message={error} />
        </div>
      )}

      {editing && (
        <div className="border-t p-4">
          <EntryForm
            initial={{
              name: category.name,
              slug: category.slug,
              description: category.description ?? "",
              position: String(category.position),
              active: category.active,
            }}
            withDescription
            submitLabel="Salvar"
            onSubmit={(v) => saveCategoryAction(toInput(v), category.id)}
            onCancel={() => setEditing(false)}
          />
        </div>
      )}

      {open && (
        <div id={panelId} className="border-t p-4">
          {category.subcategories.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma subcategoria.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {category.subcategories.map((sub) => (
                <SubcategoryRow key={sub.id} categoryId={category.id} sub={sub} canManage={canManage} />
              ))}
            </ul>
          )}
          {canManage &&
            (adding ? (
              <div className="mt-3 rounded-lg border border-dashed p-3">
                <EntryForm
                  initial={{ name: "", slug: "", description: "", position: String(category.subcategories.length + 1), active: true }}
                  submitLabel="Adicionar"
                  onSubmit={(v) => saveSubcategoryAction(category.id, toInput(v))}
                  onCancel={() => setAdding(false)}
                />
              </div>
            ) : (
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setAdding(true)}>
                <Plus /> Nova subcategoria
              </Button>
            ))}
        </div>
      )}
    </li>
  );
}

function SubcategoryRow({ categoryId, sub, canManage }: { categoryId: string; sub: AdminSubcategory; canManage: boolean }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const confirm = useConfirm();

  if (editing) {
    return (
      <li className="py-3">
        <EntryForm
          initial={{ name: sub.name, slug: sub.slug, description: "", position: String(sub.position), active: sub.active }}
          submitLabel="Salvar"
          onSubmit={(v) => saveSubcategoryAction(categoryId, toInput(v), sub.id)}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  const remove = async () => {
    const ok = await confirm({
      title: `Remover a subcategoria “${sub.name}”?`,
      description: sub.productCount
        ? `Ela será retirada de ${sub.productCount} ${sub.productCount === 1 ? "produto" : "produtos"}. Esta ação não pode ser desfeita.`
        : "Esta ação não pode ser desfeita.",
      confirmLabel: "Remover",
      tone: "destructive",
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await deleteSubcategoryAction(sub.id);
      setError(result.ok ? null : result.error);
      if (result.ok) notify(`Subcategoria “${sub.name}” removida.`);
    });
  };

  return (
    <li className="flex flex-wrap items-center gap-2 py-2 text-sm">
      <span className={cn("flex-1", !sub.active && "text-muted-foreground line-through")}>
        {sub.name}
        <span className="ml-2 text-xs text-muted-foreground">
          /{sub.slug} · {sub.productCount} {sub.productCount === 1 ? "produto" : "produtos"}
        </span>
      </span>
      {canManage && (
        <span className="flex gap-1">
          <Button variant="ghost" size="icon-sm" aria-label={`Editar ${sub.name}`} onClick={() => setEditing(true)}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon-sm" className="text-destructive" aria-label={`Remover ${sub.name}`} disabled={pending} onClick={remove}>
            <Trash2 />
          </Button>
        </span>
      )}
      {error && <span role="alert" className="w-full text-xs text-destructive">{error}</span>}
    </li>
  );
}
