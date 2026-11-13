"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormProvider, get, useForm, useFormContext, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { applyServerErrors, FormAlert, TextField } from "@/components/forms/form-fields";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import {
  PRODUCT_STATUSES,
  PRODUCT_STATUS_LABELS,
  productSchema,
  slugify,
  type ProductInput,
} from "@/lib/validation/catalog";
import { saveProductAction } from "../actions";

type Option = { id: string; name: string };
type SubOption = Option & { categoryId: string };

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm dark:bg-input/30";

export function ProductForm({
  productId,
  defaultValues,
  categories,
  subcategories,
}: {
  productId?: string;
  defaultValues: ProductInput;
  categories: Option[];
  subcategories: SubOption[];
}) {
  const router = useRouter();
  const form = useForm<ProductInput>({ resolver: zodResolver(productSchema), defaultValues });
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const isNew = !productId;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setFormError(null);
      setSaved(null);
      const result = await saveProductAction(values, productId);
      if (!result.ok) {
        setFormError(result.error);
        applyServerErrors(form, result);
        return;
      }
      if (isNew && result.data) {
        // Depois de criar, vai para a edição para adicionar as fotos.
        router.push(`/admin/produtos/${result.data.id}?novo=1`);
        return;
      }
      form.reset(values);
      setSaved(result.message ?? "Salvo.");
      router.refresh();
    }),
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <FormAlert message={formError} />

        <Section title="Informações">
          <TextField name="name" label="Nome" maxLength={160} />
          <SlugField />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="sku" label="Código (SKU)" description="Opcional. Ex.: CAD-010" maxLength={40} />
            <TextField name="price" label="Preço (R$)" inputMode="decimal" placeholder="12,90" />
          </div>
          <TextAreaField name="description" label="Descrição" rows={5} maxLength={5000} />
        </Section>

        <Section title="Promoção">
          <p className="-mt-1 text-sm text-muted-foreground">
            Opcional. Na loja aparece o preço normal riscado e o promocional. Sem datas, vale até você apagar o preço
            promocional.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField name="salePrice" label="Preço promocional (R$)" inputMode="decimal" placeholder="9,90" />
            <TextField name="saleStart" label="Começa em" type="date" description="Vazio = já vale." />
            <TextField name="saleEnd" label="Termina em" type="date" description="Inclui o dia todo." />
          </div>
        </Section>

        <Section title="Categoria">
          <CategoryFields categories={categories} subcategories={subcategories} />
        </Section>

        <Section title="Venda e estoque">
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectStatus />
            <TextField
              name="lowStockThreshold"
              label="Aviso de estoque baixo"
              description="Mostra “Últimas unidades” a partir desta quantidade."
              type="number"
              min={0}
              inputMode="numeric"
            />
          </div>
          {isNew && (
            <TextField
              name="initialStock"
              label="Estoque inicial"
              description="Depois do cadastro, o estoque muda só por ajuste (fica no histórico)."
              type="number"
              min={0}
              inputMode="numeric"
            />
          )}
          <CheckboxField name="featured" label="Destacar na página inicial" />
        </Section>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" disabled={pending || (!isNew && !form.formState.isDirty)}>
            {pending ? "Salvando…" : isNew ? "Cadastrar e adicionar fotos" : "Salvar alterações"}
          </Button>
          {saved && (
            <span role="status" className="text-sm text-muted-foreground">
              {saved}
            </span>
          )}
        </div>
      </form>
    </FormProvider>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-xl border bg-background p-5">
      <legend className="px-1 font-heading text-lg font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function SlugField() {
  const { control } = useFormContext<ProductInput>();
  const name = useWatch({ control, name: "name" });
  const slug = useWatch({ control, name: "slug" });
  const preview = slug || slugify(name ?? "") || "nome-do-produto";
  return (
    <TextField
      name="slug"
      label="Endereço na loja"
      description={`papele.com.br/produtos/${preview} — deixe vazio para gerar pelo nome.`}
      placeholder={slugify(name ?? "") || "gerado-pelo-nome"}
      maxLength={80}
    />
  );
}

function CategoryFields({ categories, subcategories }: { categories: Option[]; subcategories: SubOption[] }) {
  const { register, control, setValue, formState } = useFormContext<ProductInput>();
  const id = useId();
  const categoryId = useWatch({ control, name: "categoryId" });
  const selected = useWatch({ control, name: "subcategoryIds" }) ?? [];
  const available = subcategories.filter((s) => s.categoryId === categoryId);
  const error = (get(formState.errors, "categoryId") as { message?: string } | undefined)?.message;
  const registration = register("categoryId");

  const toggle = (subId: string) =>
    setValue("subcategoryIds", selected.includes(subId) ? selected.filter((s) => s !== subId) : [...selected, subId], {
      shouldDirty: true,
    });

  return (
    <>
      <Field data-invalid={Boolean(error)}>
        <FieldLabel htmlFor={id}>Categoria</FieldLabel>
        <select
          id={id}
          aria-invalid={Boolean(error)}
          className={selectClass}
          {...registration}
          onChange={(e) => {
            // Trocar a categoria limpa as subcategorias (elas pertencem à categoria anterior).
            setValue("subcategoryIds", [], { shouldDirty: true });
            return registration.onChange(e);
          }}
        >
          <option value="">Sem categoria</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <FieldError>{error}</FieldError>
      </Field>

      {categoryId && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Subcategorias</legend>
          {available.length === 0 ? (
            <p className="text-sm text-muted-foreground">Esta categoria ainda não tem subcategorias.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {available.map((s) => {
                const checked = selected.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className={cn(
                      "inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                      checked ? "border-primary bg-accent text-accent-foreground" : "hover:border-primary",
                    )}
                  >
                    <input type="checkbox" checked={checked} onChange={() => toggle(s.id)} className="size-4 accent-[var(--primary)]" />
                    {s.name}
                  </label>
                );
              })}
            </div>
          )}
          <p className="text-xs text-muted-foreground">Marque todas que se aplicam (ex.: Espiral + 10 matérias + Pautado).</p>
        </fieldset>
      )}
    </>
  );
}

function SelectStatus() {
  const { register } = useFormContext<ProductInput>();
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>Situação</FieldLabel>
      <select id={id} className={selectClass} {...register("status")}>
        {PRODUCT_STATUSES.map((s) => (
          <option key={s} value={s}>
            {PRODUCT_STATUS_LABELS[s]}
          </option>
        ))}
      </select>
      <FieldDescription>Só produtos “À venda” aparecem na loja.</FieldDescription>
    </Field>
  );
}

function TextAreaField({ name, label, rows, maxLength }: { name: "description"; label: string; rows: number; maxLength: number }) {
  const { register, formState } = useFormContext<ProductInput>();
  const id = useId();
  const error = formState.errors[name]?.message;
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <textarea
        id={id}
        rows={rows}
        maxLength={maxLength}
        aria-invalid={Boolean(error)}
        className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
        {...register(name)}
      />
      <FieldError>{error}</FieldError>
    </Field>
  );
}

function CheckboxField({ name, label }: { name: "featured"; label: string }) {
  const { register } = useFormContext<ProductInput>();
  return (
    <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium">
      <input type="checkbox" className="size-4 accent-[var(--primary)]" {...register(name)} />
      {label}
    </label>
  );
}
