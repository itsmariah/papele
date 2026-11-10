"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { SearchForm } from "@/components/catalog/catalog-controls";
import { catalogHref } from "@/lib/catalog/params";

type Category = { slug: string; name: string };

/**
 * Menu do celular: botão com aria-expanded, painel com busca, links e categorias.
 * Esc fecha e devolve o foco ao botão; trocar de página fecha sozinho.
 */
export function MobileMenu({ categories }: { categories: Category[] }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);

  // Fecha ao navegar (ajuste de estado durante o render, sem efeito).
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("input, a")?.focus();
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
    <div className="md:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-10 items-center justify-center rounded-full hover:bg-accent hover:text-accent-foreground"
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        <span className="sr-only">{open ? "Fechar menu" : "Abrir menu"}</span>
      </button>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className="fixed inset-x-0 top-16 bottom-0 z-50 overflow-y-auto border-t bg-background px-4 pt-4 pb-10 animate-in fade-in slide-in-from-top-2 duration-200"
        >
          <SearchForm />
          <nav aria-label="Menu" className="mt-6 flex flex-col">
            <MenuLink href="/">Início</MenuLink>
            <MenuLink href="/produtos">Todos os produtos</MenuLink>
            <MenuLink href="/carrinho">Carrinho</MenuLink>
            <MenuLink href="/conta">Minha conta</MenuLink>
            <MenuLink href="/conta/pedidos">Meus pedidos</MenuLink>
          </nav>
          {categories.length > 0 && (
            <>
              <p className="mt-6 mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Categorias</p>
              <ul className="grid grid-cols-2 gap-2">
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={catalogHref({ category: c.slug })}
                      className="flex min-h-11 items-center rounded-lg border px-3 text-sm font-medium hover:border-primary hover:text-primary"
                    >
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex min-h-12 items-center border-b text-base font-medium hover:text-primary">
      {children}
    </Link>
  );
}
