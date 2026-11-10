"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, MapPin, Package, User } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/conta", label: "Meus dados", icon: User },
  { href: "/conta/enderecos", label: "Endereços", icon: MapPin },
  { href: "/conta/favoritos", label: "Favoritos", icon: Heart },
  { href: "/conta/pedidos", label: "Pedidos", icon: Package },
];

/**
 * O pathname só existe na requisição (rotas dinâmicas como /conta/pedidos/[numero]),
 * então o item ativo é marcado dentro de um Suspense; o fallback mostra os links sem destaque.
 */
export function AccountNav() {
  return (
    <Suspense fallback={<NavLinks pathname={null} />}>
      <ActiveNav />
    </Suspense>
  );
}

function ActiveNav() {
  return <NavLinks pathname={usePathname()} />;
}

function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col" aria-label="Minha conta">
      {LINKS.map(({ href, label, icon: Icon }) => {
        const active = pathname !== null && (href === "/conta" ? pathname === href : pathname.startsWith(href));
        return (
          <Link
            key={href}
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
