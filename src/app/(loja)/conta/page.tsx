import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/session";
import { formatPhone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Meus dados" };

export default async function AccountPage() {
  const user = await requireUser("/conta");
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone")
    .eq("id", user.id)
    .single();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Meus dados</CardTitle>
          <CardDescription>Usados para identificar seus pedidos e falar com você pelo WhatsApp.</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            email={user.email ?? ""}
            defaultValues={{
              fullName: profile?.full_name ?? "",
              phone: formatPhone(profile?.phone ?? ""),
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Senha</CardTitle>
          <CardDescription>
            <Link href="/nova-senha" className="font-semibold text-primary hover:underline">
              Alterar minha senha
            </Link>
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
