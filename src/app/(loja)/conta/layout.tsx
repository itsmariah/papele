import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/app/(auth)/actions";
import { Suspense } from "react";
import { StaffPanelLink } from "@/components/layout/staff-panel-link";
import { AccountNav } from "./account-nav";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 md:grid-cols-[220px_1fr]">
      <aside className="flex flex-col gap-4">
        <h1 className="font-heading text-2xl font-semibold">Minha conta</h1>
        <AccountNav />
        <Suspense fallback={null}>
          <StaffPanelLink variant="nav" />
        </Suspense>
        <form action={signOutAction}>
          <Button type="submit" variant="ghost" className="w-full justify-start text-muted-foreground">
            <LogOut /> Sair
          </Button>
        </form>
      </aside>
      <section className="min-w-0">{children}</section>
    </div>
  );
}
