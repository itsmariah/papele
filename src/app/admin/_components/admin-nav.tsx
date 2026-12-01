"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, CalendarDays, FolderTree, LayoutDashboard, Package, ShieldCheck, Store, Tag, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type AdminNavKey = "dashboard" | "orders" | "products" | "categories" | "inventory" | "customers" | "schedule" | "team" | "store";

const ITEMS: Record<AdminNavKey, { href: string; label: string; icon: LucideIcon }> = {
  dashboard: { href: "/admin", label: "Visão geral", icon: LayoutDashboard },
  orders: { href: "/admin/pedidos", label: "Pedidos", icon: Package },
  products: { href: "/admin/produtos", label: "Produtos", icon: Tag },
  categories: { href: "/admin/categorias", label: "Categorias", icon: FolderTree },
  inventory: { href: "/admin/estoque", label: "Estoque", icon: Boxes },
  customers: { href: "/admin/clientes", label: "Clientes", icon: Users },
  schedule: { href: "/admin/folgas", label: "Folgas", icon: CalendarDays },
  team: { href: "/admin/equipe", label: "Equipe", icon: ShieldCheck },
  store: { href: "/admin/loja", label: "Loja", icon: Store },
};

/** Os itens visíveis já vêm filtrados pelo papel (servidor). Esconder link não é segurança: cada página revalida. */
export function AdminNav({ items }: { items: AdminNavKey[] }) {
  return (
    <Suspense fallback={<NavLinks items={items} pathname={null} />}>
      <ActiveNav items={items} />
    </Suspense>
  );
}

function ActiveNav({ items }: { items: AdminNavKey[] }) {
  return <NavLinks items={items} pathname={usePathname()} />;
}

function NavLinks({ items, pathname }: { items: AdminNavKey[]; pathname: string | null }) {
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col" aria-label="Painel">
      {items.map((key) => {
        const { href, label, icon: Icon } = ITEMS[key];
        const active = pathname !== null && (href === "/admin" ? pathname === href : pathname.startsWith(href));
        return (
          <Link
            key={key}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap hover:bg-accent hover:text-accent-foreground",
              active && "bg-accent text-accent-foreground",
            )}
          >
            <Icon className="size-4" /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
