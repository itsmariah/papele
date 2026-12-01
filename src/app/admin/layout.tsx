import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink, PenLine } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { siteConfig } from "@/config/site";
import { can, type Permission } from "@/lib/auth/permissions";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { requireStaff } from "@/lib/auth/session";
import { AdminNav, type AdminNavKey } from "./_components/admin-nav";
import { SearchTrigger } from "./_components/command-palette";

const NAV: { key: AdminNavKey; permission: Permission }[] = [
  { key: "dashboard", permission: "orders.view" },
  { key: "orders", permission: "orders.view" },
  { key: "products", permission: "catalog.view" },
  { key: "categories", permission: "catalog.view" },
  { key: "inventory", permission: "catalog.view" },
  { key: "customers", permission: "customers.view" },
  { key: "schedule", permission: "schedule.view" },
  { key: "team", permission: "team.manage" },
  { key: "store", permission: "store.settings" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="paper-grid-soft flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-40 border-b bg-background">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
          <Link href="/admin" className="group inline-flex shrink-0 items-center gap-2 font-heading text-xl font-semibold text-primary">
            <span className="sticker flex size-8 -rotate-6 items-center justify-center bg-primary! text-primary-foreground! transition-transform duration-300 group-hover:rotate-6">
              <PenLine className="size-4" aria-hidden />
            </span>
            {siteConfig.name}
            <span className="washi washi-sky flex h-5 -rotate-2 items-center px-2.5 font-sans text-xs font-semibold text-foreground/80">
              Painel
            </span>
          </Link>
          <div className="flex items-center gap-3 text-sm sm:gap-4">
            <SearchTrigger />
            <Suspense fallback={null}>
              <RoleLabel />
            </Suspense>
            <Link href="/" className="hidden items-center gap-1 text-muted-foreground hover:text-primary md:inline-flex">
              Ver loja <ExternalLink className="size-3.5" />
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 md:grid-cols-[200px_1fr]">
        {/* No celular o menu é uma barra fixa embaixo (fora do fluxo): o aside some do grid. */}
        <aside className="max-md:contents">
          <Suspense fallback={<div className="hidden h-24 animate-pulse rounded-lg bg-muted md:block" />}>
            <Nav />
          </Suspense>
        </aside>
        <main className="min-w-0 pb-20 md:pb-0">{children}</main>
      </div>
    </div>
  );
}

/** Garante que só a equipe vê o painel e mostra só os módulos do papel. */
async function Nav() {
  const { role } = await requireStaff("operator");
  return <AdminNav items={NAV.filter((item) => can(role, item.permission)).map((item) => item.key)} />;
}

async function RoleLabel() {
  const { role } = await requireStaff("operator");
  return <span className="hidden text-muted-foreground sm:inline">{ROLE_LABELS[role]}</span>;
}
