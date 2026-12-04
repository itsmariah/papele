import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/session";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { STORE_ADDRESS_MAX, STORE_HOURS_MAX, storeContactFormValues } from "@/lib/validation/store";
import { saveStoreAddressAction, saveStoreHoursAction } from "./actions";
import { StoreContactForm } from "./contact-form";
import { StoreTextSettingForm } from "./text-setting-form";

export const metadata: Metadata = { title: "Loja" };

export default async function StoreSettingsPage() {
  await requirePermission("store.settings");
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { data, error } = await supabase
    .from("store_settings")
    .select("address, business_hours, whatsapp_number, phone_number, contact_email, instagram_url")
    .eq("store_id", store.id)
    .maybeSingle();
  if (error) console.error("store_settings", error);

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Loja</h1>
        <p className="text-sm text-muted-foreground">Informações da loja exibidas aos clientes.</p>
      </div>

      <section className="rounded-xl border bg-background p-4" aria-labelledby="contato-loja">
        <h2 id="contato-loja" className="mb-3 font-medium">
          Contato
        </h2>
        <StoreContactForm
          defaultValues={storeContactFormValues({
            whatsapp_number: data?.whatsapp_number ?? null,
            phone_number: data?.phone_number ?? null,
            contact_email: data?.contact_email ?? null,
            instagram_url: data?.instagram_url ?? null,
          })}
        />
      </section>

      <section className="rounded-xl border bg-background p-4" aria-labelledby="horario-loja">
        <h2 id="horario-loja" className="mb-3 font-medium">
          Horário de funcionamento
        </h2>
        <StoreTextSettingForm
          initialValue={data?.business_hours ?? ""}
          maxLength={STORE_HOURS_MAX}
          label="Dias e horários"
          description="Uma linha por dia ou grupo de dias. Aparece no rodapé da loja."
          placeholder={"Segunda a sexta: 08:00–18:00\nSábado: 08:00–13:00\nDomingo: Fechado"}
          submitLabel="Salvar horário"
          rows={4}
          action={saveStoreHoursAction}
        />
      </section>

      <section className="rounded-xl border bg-background p-4" aria-labelledby="endereco-loja">
        <h2 id="endereco-loja" className="mb-3 font-medium">
          Endereço
        </h2>
        <StoreTextSettingForm
          initialValue={data?.address ?? ""}
          maxLength={STORE_ADDRESS_MAX}
          label="Endereço para retirada"
          description="Aparece no rodapé da loja e para o cliente que escolhe “Retirar na loja”."
          placeholder="Ex.: Rua das Papoulas, 123 — Centro, João Pessoa/PB"
          submitLabel="Salvar endereço"
          action={saveStoreAddressAction}
        />
      </section>
    </div>
  );
}
