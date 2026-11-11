"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { MapPin, Store, Truck } from "lucide-react";
import { FormAlert } from "@/components/forms/form-fields";
import { Button } from "@/components/ui/button";
import { formatCents } from "@/lib/format";
import { cn } from "@/lib/utils";
import { placeOrderAction } from "./actions";

export type CheckoutAddress = {
  id: string;
  label: string;
  line1: string;
  line2: string;
  neighborhood: string;
  /** `null` = bairro fora da área de entrega. */
  feeCents: number | null;
  isDefault: boolean;
};

type Item = { productId: string; name: string; quantity: number; lineTotalCents: number };

type Props = {
  items: Item[];
  subtotalCents: number;
  addresses: CheckoutAddress[];
  pickupAddress: string | null;
  disabled?: boolean;
};

const NOTES_MAX = 500;

export function CheckoutForm({ items, subtotalCents, addresses, pickupAddress, disabled }: Props) {
  const deliverable = addresses.filter((a) => a.feeCents !== null);
  const initialAddress = deliverable.find((a) => a.isDefault) ?? deliverable[0];

  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">(initialAddress ? "delivery" : "pickup");
  const [addressId, setAddressId] = useState(initialAddress?.id ?? "");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const notesId = useId();

  const address = addresses.find((a) => a.id === addressId);
  const feeCents = fulfillment === "delivery" ? (address?.feeCents ?? null) : 0;
  const canSubmit = !disabled && !pending && (fulfillment === "pickup" || (address && address.feeCents !== null));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    startTransition(async () => {
      const result = await placeOrderAction(
        fulfillment === "delivery" ? { fulfillment, addressId, notes } : { fulfillment, notes },
      );
      // Sucesso redireciona para a página do pedido; aqui só chegam erros.
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_340px]" noValidate>
      <div className="flex flex-col gap-8">
        <FormAlert message={error} />

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 font-heading text-lg font-semibold">Como você quer receber?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Choice
              name="fulfillment"
              checked={fulfillment === "delivery"}
              onChange={() => setFulfillment("delivery")}
              icon={Truck}
              title="Entrega"
              description="No endereço que você escolher"
            />
            <Choice
              name="fulfillment"
              checked={fulfillment === "pickup"}
              onChange={() => setFulfillment("pickup")}
              icon={Store}
              title="Retirar na loja"
              description={pickupAddress ?? "Sem taxa de entrega"}
            />
          </div>
        </fieldset>

        {fulfillment === "delivery" && (
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 font-heading text-lg font-semibold">Endereço de entrega</legend>
            {addresses.length === 0 && <p className="text-sm text-muted-foreground">Você ainda não tem endereços salvos.</p>}
            {addresses.map((a) => (
              <Choice
                key={a.id}
                name="address"
                checked={addressId === a.id}
                onChange={() => setAddressId(a.id)}
                disabled={a.feeCents === null}
                icon={MapPin}
                title={a.label}
                description={`${a.line1} · ${a.line2}`}
                aside={
                  a.feeCents === null ? (
                    <span className="text-xs font-medium text-destructive">Não entregamos em {a.neighborhood}</span>
                  ) : (
                    <span className="text-sm font-semibold">{a.feeCents === 0 ? "Grátis" : formatCents(a.feeCents)}</span>
                  )
                }
              />
            ))}
            <Link href="/conta/enderecos" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
              Gerenciar endereços
            </Link>
            {addresses.length > 0 && deliverable.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Ainda não entregamos nos bairros dos seus endereços. Você pode retirar na loja.
              </p>
            )}
          </fieldset>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor={notesId} className="font-heading text-lg font-semibold">
            Observações <span className="text-sm font-normal text-muted-foreground">(opcional)</span>
          </label>
          <textarea
            id={notesId}
            value={notes}
            onChange={(e) => setNotes(e.target.value.slice(0, NOTES_MAX))}
            rows={3}
            maxLength={NOTES_MAX}
            placeholder="Ex.: embrulhar para presente, melhor horário para entrega…"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <p className="text-right text-xs text-muted-foreground">
            {notes.length}/{NOTES_MAX}
          </p>
        </div>
      </div>

      <aside className="flex h-fit flex-col gap-4 rounded-xl border p-5 lg:sticky lg:top-24">
        <h2 className="font-heading text-lg font-semibold">Seu pedido</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {items.map((i) => (
            <li key={i.productId} className="flex justify-between gap-3">
              <span className="min-w-0">
                <span className="text-muted-foreground">{i.quantity}×</span> {i.name}
              </span>
              <span className="shrink-0">{formatCents(i.lineTotalCents)}</span>
            </li>
          ))}
        </ul>
        <dl className="flex flex-col gap-2 border-t pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd>{formatCents(subtotalCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{fulfillment === "delivery" ? "Entrega" : "Retirada"}</dt>
            <dd>{feeCents === null ? "—" : feeCents === 0 ? "Grátis" : formatCents(feeCents)}</dd>
          </div>
          <div className="flex justify-between border-t pt-3 text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatCents(subtotalCents + (feeCents ?? 0))}</dd>
          </div>
        </dl>
        <Button type="submit" size="lg" disabled={!canSubmit}>
          {pending ? "Enviando pedido…" : "Fazer pedido"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Depois de fazer o pedido, você envia o resumo pelo WhatsApp e a loja confirma disponibilidade e pagamento.
        </p>
      </aside>
    </form>
  );
}

function Choice({
  name,
  checked,
  onChange,
  disabled,
  icon: Icon,
  title,
  description,
  aside,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  aside?: React.ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
        checked ? "border-primary bg-accent/40" : "hover:border-primary/50",
        disabled && "cursor-not-allowed opacity-60 hover:border-border",
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} disabled={disabled} className="sr-only" />
      <Icon className={cn("mt-0.5 size-5 shrink-0", checked ? "text-primary" : "text-muted-foreground")} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium">{title}</span>
        <span className="text-sm whitespace-pre-line text-muted-foreground">{description}</span>
      </span>
      {aside && <span className="shrink-0 self-center">{aside}</span>}
    </label>
  );
}
