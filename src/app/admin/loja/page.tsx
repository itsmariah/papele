import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/session";
import { getCurrentStore } from "@/lib/store";
import { STORE_ADDRESS_MAX } from "@/lib/store-settings";
import { createClient } from "@/lib/supabase/server";
import { StoreAddressForm } from "./address-form";

export const metadata: Metadata = { title: "Loja" };

export default async function StoreSettingsPage() {
  await requirePermission("store.settings");
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { data, error } = await supabase.from("store_settings").select("address").eq("store_id", store.id).maybeSingle();
  if (error) console.error("store_settings", error);

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Loja</h1>
        <p className="text-sm text-muted-foreground">Informações da loja exibidas aos clientes.</p>
      </div>

      <section className="rounded-xl border bg-background p-4" aria-labelledby="endereco-loja">
        <h2 id="endereco-loja" className="mb-3 font-medium">
          Endereço
        </h2>
        <StoreAddressForm initialAddress={data?.address ?? ""} maxLength={STORE_ADDRESS_MAX} />
      </section>
    </div>
  );
}
