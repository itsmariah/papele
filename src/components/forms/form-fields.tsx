"use client";

import { useId } from "react";
import { get, useFormContext } from "react-hook-form";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/actions";
import { cn } from "@/lib/utils";

type TextFieldProps = {
  name: string;
  label: string;
  description?: string;
  /** Formata o valor enquanto o usuário digita (ex.: máscara de CEP). */
  mask?: (value: string) => string;
  className?: string;
} & Omit<React.ComponentProps<typeof Input>, "name" | "className">;

/** Campo de texto ligado ao formulário (react-hook-form) via contexto. */
export function TextField({ name, label, description, mask, className, ...inputProps }: TextFieldProps) {
  const { register, formState } = useFormContext();
  const id = useId();
  const error = (get(formState.errors, name) as { message?: string } | undefined)?.message;
  const registration = register(name);

  return (
    <Field data-invalid={Boolean(error)} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={description ? `${id}-desc` : undefined}
        {...inputProps}
        {...registration}
        onChange={(e) => {
          if (mask) e.target.value = mask(e.target.value);
          return registration.onChange(e);
        }}
      />
      {description && !error && <FieldDescription id={`${id}-desc`}>{description}</FieldDescription>}
      <FieldError>{error}</FieldError>
    </Field>
  );
}

type SelectFieldProps = {
  name: string;
  label: string;
  options: readonly string[];
  placeholder?: string;
  className?: string;
} & Omit<React.ComponentProps<"select">, "name" | "className">;

export function SelectField({ name, label, options, placeholder, className, ...props }: SelectFieldProps) {
  const { register, formState } = useFormContext();
  const id = useId();
  const error = (get(formState.errors, name) as { message?: string } | undefined)?.message;

  return (
    <Field data-invalid={Boolean(error)} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        className={cn(
          "h-8 w-full rounded-lg border border-input bg-transparent px-2 text-base outline-none md:text-sm",
          "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30",
        )}
        {...props}
        {...register(name)}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <FieldError>{error}</FieldError>
    </Field>
  );
}

/** Mensagem de erro geral do formulário. */
export function FormAlert({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

/**
 * Aplica no formulário os erros devolvidos pela Server Action
 * (o servidor sempre revalida, mesmo que o navegador já tenha validado).
 */
export function applyServerErrors(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  form: { setError: (name: any, error: { message?: string }) => void },
  result: ActionResult<unknown>,
) {
  if (result.ok || !result.fieldErrors) return;
  for (const [path, messages] of Object.entries(result.fieldErrors)) {
    form.setError(path, { message: messages[0] });
  }
}
