import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ShoppingCart, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/catalog/empty-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { getCartDetails } from "@/lib/cart/details";
import { getDeliveryFeeLookup } from "@/lib/orders/delivery";
import { formatStoreAddress } from "@/lib/orders/format";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { CheckoutForm, type CheckoutAddress } from "./checkout-form";

export const metadata: Metadata = { title: "Finalizar pedido" };

export default function CheckoutPage() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="font-heading text-3xl font-semibold">Finalizar pedido</h1>
      <Suspense fallback={<CheckoutSkeleton />}>
        <CheckoutContent />
      </Suspense>
    </section>
  );
}

async function CheckoutContent() {
  const user = await requireUser("/checkout");
  const [cart, store, supabase] = await Promise.all([getCartDetails(), getCurrentStore(), createClient()]);

  if (cart.items.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState icon={ShoppingCart} title="Seu carrinho está vazio">
          <Button nativeButton={false} render={<Link href="/produtos" />}>
            Ver produtos
          </Button>
        </EmptyState>
      </div>
    );
  }

  if (cart.hasIssues) {
    return (
      <Alert variant="destructive" className="mt-6">
        <TriangleAlert />
        <AlertTitle>Alguns itens do carrinho mudaram</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          <p>Um ou mais produtos saíram de linha ou tiveram o estoque reduzido.</p>
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/carrinho" />}>
            Revisar carrinho
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const [{ data: profile }, { data: addresses }, { data: settings }, feeOf] = await Promise.all([
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
    supabase
      .from("customer_addresses")
      .select("id, label, street, number, complement, neighborhood, city, state, is_default")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false })
      .order("created_at"),
    supabase.from("store_settings").select("address").eq("store_id", store.id).maybeSingle(),
    getDeliveryFeeLookup(store.id),
  ]);

  const missingContact = !profile?.full_name?.trim() || !profile.phone;
  const checkoutAddresses: CheckoutAddress[] = (addresses ?? []).map((a) => ({
    id: a.id,
    label: a.label,
    line1: `${a.street}, ${a.number} — ${a.complement}`,
    line2: `${a.neighborhood}, ${a.city}/${a.state}`,
    neighborhood: a.neighborhood,
    feeCents: feeOf(a),
    isDefault: a.is_default,
  }));

  return (
    <div className="mt-6 flex flex-col gap-6">
      {missingContact && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>Complete seus dados</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <p>Precisamos do seu nome e WhatsApp para combinar o pedido.</p>
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/conta" />}>
              Ir para Minha conta
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <CheckoutForm
        items={cart.items.map((i) => ({
          productId: i.productId,
          name: i.name,
          quantity: i.quantity,
          lineTotalCents: i.lineTotalCents,
        }))}
        subtotalCents={cart.subtotalCents}
        addresses={checkoutAddresses}
        pickupAddress={formatStoreAddress(settings?.address)}
        disabled={missingContact}
      />
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]" aria-busy="true" aria-label="Carregando">
      <div className="h-80 animate-pulse rounded-xl bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
