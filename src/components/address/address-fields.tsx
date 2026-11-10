"use client";

import { useEffect, useRef, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { SelectField, TextField } from "@/components/forms/form-fields";
import { FieldDescription } from "@/components/ui/field";
import { formatCep, onlyDigits } from "@/lib/format";
import { UFS } from "@/lib/validation/address";
import { lookupCep } from "@/lib/viacep";

type Props = {
  /** Prefixo do caminho no formulário, ex.: "address." no cadastro. */
  prefix?: string;
  showLabel?: boolean;
};

/**
 * Campos de endereço com preenchimento automático pelo CEP.
 * Campos preenchidos continuam editáveis; falhas permitem preenchimento manual.
 */
export function AddressFields({ prefix = "", showLabel = false }: Props) {
  const { control, setValue, getValues, setFocus } = useFormContext();
  const cep = useWatch({ control, name: `${prefix}cep` }) as string | undefined;
  const [status, setStatus] = useState<"idle" | "loading" | "found" | "not_found" | "unavailable">("idle");
  const lastLookup = useRef<string | null>(null);

  useEffect(() => {
    const digits = onlyDigits(cep ?? "");
    if (digits.length !== 8 || digits === lastLookup.current) return;
    lastLookup.current = digits;

    const controller = new AbortController();
    setStatus("loading");
    lookupCep(digits, controller.signal)
      .then((result) => {
        setStatus(result.status);
        if (result.status !== "found") return;
        const fill = (field: string, value: string) => {
          // Só sobrescreve com dado útil; o cliente pode corrigir depois.
          if (value) setValue(`${prefix}${field}`, value, { shouldValidate: true, shouldDirty: true });
        };
        fill("street", result.street);
        fill("neighborhood", result.neighborhood);
        fill("city", result.city);
        fill("state", result.state);
        setFocus(`${prefix}${getValues(`${prefix}street`) ? "number" : "street"}`);
      })
      .catch(() => {
        /* busca cancelada */
      });
    return () => controller.abort();
  }, [cep, prefix, setValue, getValues, setFocus]);

  const cepHint = {
    idle: "Digite o CEP para preencher o endereço automaticamente.",
    loading: null,
    found: "Endereço encontrado. Confira e complete os dados.",
    not_found: "CEP não encontrado. Preencha o endereço manualmente.",
    unavailable: "Não foi possível consultar o CEP agora. Preencha manualmente.",
  }[status];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
      {showLabel && (
        <TextField
          name={`${prefix}label`}
          label="Nome do endereço"
          placeholder="Casa, Trabalho…"
          className="sm:col-span-6"
        />
      )}

      <div className="sm:col-span-3">
        <TextField
          name={`${prefix}cep`}
          label="CEP"
          placeholder="00000-000"
          inputMode="numeric"
          autoComplete="postal-code"
          mask={formatCep}
          maxLength={9}
        />
        <FieldDescription className="mt-1.5 flex items-center gap-1.5" aria-live="polite">
          {status === "loading" ? (
            <>
              <Loader2 className="size-3.5 animate-spin" /> Buscando endereço…
            </>
          ) : (
            cepHint
          )}
        </FieldDescription>
      </div>

      <TextField
        name={`${prefix}street`}
        label="Rua / avenida"
        placeholder="Av. Epitácio Pessoa"
        autoComplete="address-line1"
        className="sm:col-span-6"
      />
      <TextField
        name={`${prefix}number`}
        label="Número"
        placeholder="123"
        className="sm:col-span-2"
      />
      <TextField
        name={`${prefix}complement`}
        label="Complemento"
        placeholder="Apto 101, Casa, Bloco B"
        autoComplete="address-line2"
        className="sm:col-span-4"
      />
      <TextField
        name={`${prefix}neighborhood`}
        label="Bairro"
        placeholder="Seu bairro"
        className="sm:col-span-6"
      />
      <TextField
        name={`${prefix}city`}
        label="Cidade"
        placeholder="João Pessoa"
        autoComplete="address-level2"
        className="sm:col-span-4"
      />
      <SelectField
        name={`${prefix}state`}
        label="Estado"
        options={UFS}
        placeholder="UF"
        autoComplete="address-level1"
        className="sm:col-span-2"
      />
      <TextField
        name={`${prefix}reference`}
        label="Ponto de referência"
        placeholder="Próximo à padaria, portão azul…"
        className="sm:col-span-6"
      />
    </div>
  );
}
