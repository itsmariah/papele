"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, CalendarDays, FolderTree, LayoutDashboard, Package, ShieldCheck, Store, Tag, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { NewOrderNotice, OrderSoundToggle, useOrdersPulse } from "./orders-pulse";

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
  const watchOrders = items.includes("orders");
  const { awaiting, newOrder, dismissNewOrder } = useOrdersPulse(watchOrders);
  return (
    <>
      <Suspense fallback={<NavLinks items={items} pathname={null} awaiting={awaiting} />}>
        <ActiveNav items={items} awaiting={awaiting} />
      </Suspense>
      {watchOrders && (
        <>
          <OrderSoundToggle className="mt-2 hidden md:flex" />
          <NewOrderNotice number={newOrder} onDismiss={dismissNewOrder} />
        </>
      )}
    </>
  );
}

function ActiveNav({ items, awaiting }: { items: AdminNavKey[]; awaiting: number }) {
  return <NavLinks items={items} pathname={usePathname()} awaiting={awaiting} />;
}

function NavLinks({ items, pathname, awaiting }: { items: AdminNavKey[]; pathname: string | null; awaiting: number }) {
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col" aria-label="Painel">
      {items.map((key) => {
        const { href, label, icon: Icon } = ITEMS[key];
        const active = pathname !== null && (href === "/admin" ? pathname === href : pathname.startsWith(href));
        const badge = key === "orders" && awaiting > 0 ? awaiting : null;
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
            {badge !== null && (
              <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
                {badge > 99 ? "99+" : badge}
                <span className="sr-only"> aguardando confirmação</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
