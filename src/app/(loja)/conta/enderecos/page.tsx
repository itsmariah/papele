import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AddressManager } from "./address-manager";

export const metadata: Metadata = { title: "Endereços" };

export default async function AddressesPage() {
  const user = await requireUser("/conta/enderecos");
  const supabase = await createClient();
  const { data: addresses } = await supabase
    .from("customer_addresses")
    .select("id, label, cep, street, number, complement, neighborhood, city, state, reference, is_default")
    .eq("user_id", user.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });

  return <AddressManager addresses={addresses ?? []} />;
}
