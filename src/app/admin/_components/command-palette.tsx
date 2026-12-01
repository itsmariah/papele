"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowRight, Boxes, CornerDownLeft, Loader2, Package, Search, Users, type LucideIcon } from "lucide-react";
import type { SearchHit, SearchResults } from "@/app/api/admin/busca/route";
import { cn } from "@/lib/utils";

const OPEN_EVENT = "papele:admin:search";
const DEBOUNCE_MS = 200;

export type PaletteLink = { href: string; label: string; icon: LucideIcon };

type Group = { key: string; label: string; icon: LucideIcon; hits: SearchHit[] };

/** Abre a busca de qualquer lugar (botão do cabeçalho). */
export const openAdminSearch = () => window.dispatchEvent(new Event(OPEN_EVENT));

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Botão "Buscar… Ctrl K" do cabeçalho do painel. */
export function SearchTrigger() {
  return (
    <button
      type="button"
      onClick={openAdminSearch}
      className="inline-flex h-9 items-center gap-2 rounded-lg border bg-muted/40 px-2.5 text-sm text-muted-foreground hover:border-primary/40 hover:text-foreground sm:w-56"
    >
      <Search className="size-4" aria-hidden />
      <span className="hidden sm:inline">Buscar…</span>
      <span className="sr-only sm:hidden">Buscar no painel</span>
      <kbd className="ml-auto hidden rounded border bg-background px-1.5 font-sans text-[11px] sm:inline">Ctrl K</kbd>
    </button>
  );
}

/**
 * Busca geral do painel: páginas (filtradas no navegador) + pedidos, produtos e
 * clientes (servidor, por permissão). Ctrl/⌘+K abre; setas escolhem; Enter abre.
 */
export function CommandPalette({ pages }: { pages: PaletteLink[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const optionId = useId();
  const listRef = useRef<HTMLDivElement>(null);

  // Atalho global e o botão do cabeçalho.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  // Consulta o servidor um pouco depois de parar de digitar (cancela a anterior).
  const term = query.trim();
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (term.length < 2 && !/^\d+$/.test(term)) {
        setResults(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/busca?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (res.ok) setResults((await res.json()) as SearchResults);
      } catch {
        // Cancelada ou sem rede: mantém o que já estava.
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, open]);

  const groups = useMemo<Group[]>(() => {
    const n = normalize(term);
    const pageHits = pages
      .filter((p) => !n || normalize(p.label).includes(n))
      .map((p) => ({ href: p.href, title: p.label, detail: "Ir para a página" }));
    return [
      { key: "pages", label: "Páginas", icon: ArrowRight, hits: pageHits },
      { key: "orders", label: "Pedidos", icon: Package, hits: results?.orders ?? [] },
      { key: "products", label: "Produtos", icon: Boxes, hits: results?.products ?? [] },
      { key: "customers", label: "Clientes", icon: Users, hits: results?.customers ?? [] },
    ].filter((g) => g.hits.length > 0);
  }, [pages, results, term]);

  const flat = groups.flatMap((g) => g.hits);
  const current = Math.min(active, Math.max(flat.length - 1, 0));

  const go = (hit: SearchHit | undefined) => {
    if (!hit) return;
    setOpen(false);
    router.push(hit.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (flat.length === 0) return;
      const next = (current + (e.key === "ArrowDown" ? 1 : -1) + flat.length) % flat.length;
      setActive(next);
      listRef.current?.querySelector(`#${CSS.escape(`${optionId}-${next}`)}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(flat[current]);
    }
  };

  let index = -1;
  const searched = results !== null;
  const nothing = term.length > 0 && flat.length === 0 && !loading && (searched || term.length < 2);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setQuery("");
          setResults(null);
          setActive(0);
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed top-[12vh] left-1/2 z-50 flex max-h-[70vh] w-[36rem] max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl transition-[scale,opacity] duration-150 data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
          <Dialog.Title className="sr-only">Buscar no painel</Dialog.Title>
          <div className="flex items-center gap-2 border-b px-4">
            {loading ? (
              <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
            ) : (
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            )}
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Pedido nº, cliente, produto ou página…"
              role="combobox"
              aria-expanded={flat.length > 0}
              aria-controls={listId}
              aria-activedescendant={flat.length ? `${optionId}-${current}` : undefined}
              aria-autocomplete="list"
              className="h-13 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
            <kbd className="hidden rounded border px-1.5 text-[11px] text-muted-foreground sm:inline">Esc</kbd>
          </div>

          <div ref={listRef} id={listId} role="listbox" aria-label="Resultados" className="overflow-y-auto p-2">
            {groups.map((g) => (
              <div key={g.key} role="group" aria-label={g.label} className="mb-1">
                <p className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">{g.label}</p>
                {g.hits.map((hit) => {
                  index += 1;
                  const i = index;
                  return (
                    <div
                      key={`${g.key}-${hit.href}`}
                      id={`${optionId}-${i}`}
                      role="option"
                      aria-selected={i === current}
                      onMouseMove={() => i !== current && setActive(i)}
                      onClick={() => go(hit)}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2",
                        i === current && "bg-accent text-accent-foreground",
                      )}
                    >
                      <g.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{hit.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{hit.detail}</span>
                      </span>
                      {i === current && <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
                    </div>
                  );
                })}
              </div>
            ))}
            {nothing && <p className="px-2 py-6 text-center text-sm text-muted-foreground">Nada encontrado para “{term}”.</p>}
          </div>

          <p className="hidden border-t px-4 py-2 text-xs text-muted-foreground sm:block">
            ↑ ↓ para escolher · Enter para abrir · Esc para fechar
          </p>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
