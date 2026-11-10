import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { getStaffRole } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

/**
 * Atalho para o painel, só para quem é da equipe (lê a sessão: use dentro de <Suspense>).
 * É só conveniência — o /admin confere o papel de novo no servidor.
 */
export async function StaffPanelLink({ variant = "icon" }: { variant?: "icon" | "nav" }) {
  const role = await getStaffRole();
  if (!role) return null;
  if (variant === "nav") {
    return (
      <Link
        href="/admin"
        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap text-primary hover:bg-accent"
      >
        <LayoutDashboard className="size-4" aria-hidden /> Painel da loja
      </Link>
    );
  }
  return (
    <Link
      href="/admin"
      aria-label="Painel da loja"
      className={cn("inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-primary hover:bg-accent")}
    >
      <LayoutDashboard className="size-4" aria-hidden />
      <span className="hidden lg:inline">Painel</span>
    </Link>
  );
}
