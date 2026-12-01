"use client";

import { Suspense, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  CalendarDays,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  Menu,
  Package,
  ShieldCheck,
  Store,
  Tag,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";
import { NewOrderNotice, OrderSoundToggle, useOrdersPulse } from "./orders-pulse";

export type AdminNavKey = "dashboard" | "orders" | "products" | "categories" | "inventory" | "customers" | "schedule" | "team" | "store";

const ITEMS: Record<AdminNavKey, { href: string; label: string; short: string; icon: LucideIcon }> = {
  dashboard: { href: "/admin", label: "Visão geral", short: "Resumo", icon: LayoutDashboard },
  orders: { href: "/admin/pedidos", label: "Pedidos", short: "Pedidos", icon: Package },
  products: { href: "/admin/produtos", label: "Produtos", short: "Produtos", icon: Tag },
  categories: { href: "/admin/categorias", label: "Categorias", short: "Categorias", icon: FolderTree },
  inventory: { href: "/admin/estoque", label: "Estoque", short: "Estoque", icon: Boxes },
  customers: { href: "/admin/clientes", label: "Clientes", short: "Clientes", icon: Users },
  schedule: { href: "/admin/folgas", label: "Folgas", short: "Folgas", icon: CalendarDays },
  team: { href: "/admin/equipe", label: "Equipe", short: "Equipe", icon: ShieldCheck },
  store: { href: "/admin/loja", label: "Loja", short: "Loja", icon: Store },
};

/** Ordem de preferência para a barra inferior do celular (o resto vai para "Mais"). */
const MOBILE_PRIORITY: AdminNavKey[] = ["dashboard", "orders", "inventory", "schedule", "products", "customers"];
const MOBILE_SLOTS = 5;

const isActive = (href: string, pathname: string | null) =>
  pathname !== null && (href === "/admin" ? pathname === href : pathname.startsWith(href));

/** Os itens visíveis já vêm filtrados pelo papel (servidor). Esconder link não é segurança: cada página revalida. */
export function AdminNav({ items }: { items: AdminNavKey[] }) {
  const watchOrders = items.includes("orders");
  const { awaiting, newOrder, dismissNewOrder } = useOrdersPulse(watchOrders);
  return (
    <>
      <Suspense fallback={<Navs items={items} pathname={null} awaiting={awaiting} watchOrders={watchOrders} />}>
        <ActiveNavs items={items} awaiting={awaiting} watchOrders={watchOrders} />
      </Suspense>
      {watchOrders && <NewOrderNotice number={newOrder} onDismiss={dismissNewOrder} />}
      <CommandPalette pages={items.map((key) => ({ href: ITEMS[key].href, label: ITEMS[key].label, icon: ITEMS[key].icon }))} />
    </>
  );
}

type NavProps = { items: AdminNavKey[]; awaiting: number; watchOrders: boolean };

function ActiveNavs(props: NavProps) {
  return <Navs {...props} pathname={usePathname()} />;
}

function Navs({ items, pathname, awaiting, watchOrders }: NavProps & { pathname: string | null }) {
  return (
    <>
      {/* Computador/tablet: lista lateral. */}
      <div className="hidden md:block">
        <nav className="flex flex-col gap-1" aria-label="Painel">
          {items.map((key) => {
            const { href, label, icon: Icon } = ITEMS[key];
            const active = isActive(href, pathname);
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
                {key === "orders" && <Badge count={awaiting} className="ml-auto" />}
              </Link>
            );
          })}
        </nav>
        {watchOrders && <OrderSoundToggle className="mt-2" />}
      </div>

      {/* Celular: barra fixa embaixo + "Mais". */}
      <MobileTabBar items={items} pathname={pathname} awaiting={awaiting} watchOrders={watchOrders} />
    </>
  );
}

function MobileTabBar({ items, pathname, awaiting, watchOrders }: NavProps & { pathname: string | null }) {
  const fitsAll = items.length <= MOBILE_SLOTS;
  const primary = fitsAll
    ? items
    : [...items].sort((a, b) => rank(a) - rank(b)).slice(0, MOBILE_SLOTS - 1);
  const rest = items.filter((key) => !primary.includes(key));
  const restActive = rest.some((key) => isActive(ITEMS[key].href, pathname));

  return (
    <nav
      aria-label="Painel"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="flex">
        {primary.map((key) => {
          const { href, short, icon: Icon } = ITEMS[key];
          const active = isActive(href, pathname);
          return (
            <li key={key} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span className="relative">
                  <Icon className="size-5" aria-hidden />
                  {key === "orders" && <Badge count={awaiting} className="absolute -top-1.5 -right-3" />}
                </span>
                {short}
              </Link>
            </li>
          );
        })}
        {rest.length > 0 && (
          <li className="flex-1">
            <MoreSheet items={rest} pathname={pathname} active={restActive} watchOrders={watchOrders} />
          </li>
        )}
      </ul>
    </nav>
  );
}

const rank = (key: AdminNavKey) => {
  const i = MOBILE_PRIORITY.indexOf(key);
  return i === -1 ? MOBILE_PRIORITY.length : i;
};

/**
 * Painel "Mais" do celular: os demais módulos, o som de pedido novo e o link da loja.
 * Esc fecha e devolve o foco ao botão; trocar de página fecha sozinho.
 */
function MoreSheet({
  items,
  pathname,
  active,
  watchOrders,
}: {
  items: AdminNavKey[];
  pathname: string | null;
  active: boolean;
  watchOrders: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const sheetId = useId();
  const titleId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  // Fecha ao navegar (ajuste de estado durante o render, sem efeito).
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    sheetRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={sheetId}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
          active || open ? "text-primary" : "text-muted-foreground",
        )}
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        Mais
      </button>

      {open && (
        <>
          <div className="fixed inset-0 bottom-14 z-40 bg-black/30 animate-in fade-in" aria-hidden onClick={() => setOpen(false)} />
          <div
            ref={sheetRef}
            id={sheetId}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-50 rounded-t-2xl border-t bg-background px-4 pt-4 pb-5 shadow-lg animate-in slide-in-from-bottom-4 fade-in duration-200"
          >
            <h2 id={titleId} className="mb-3 text-sm font-medium text-muted-foreground">
              Mais opções
            </h2>
            <ul className="grid grid-cols-2 gap-2">
              {items.map((key) => {
                const { href, label, icon: Icon } = ITEMS[key];
                const current = isActive(href, pathname);
                return (
                  <li key={key}>
                    <Link
                      href={href}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "flex min-h-12 items-center gap-2 rounded-lg border px-3 text-sm font-medium hover:border-primary hover:text-primary",
                        current && "border-primary bg-primary/5 text-primary",
                      )}
                    >
                      <Icon className="size-4" aria-hidden /> {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex flex-col border-t pt-2">
              {watchOrders && <OrderSoundToggle className="min-h-11 px-1" />}
              <Link href="/" className="flex min-h-11 items-center gap-2 px-1 text-sm text-muted-foreground hover:text-primary">
                <ExternalLink className="size-4" aria-hidden /> Ver loja
              </Link>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function Badge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
      <span className="sr-only"> aguardando confirmação</span>
    </span>
  );
}
