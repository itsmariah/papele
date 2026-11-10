"use client";

import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { THEME_STORAGE_KEY } from "./theme-script";

/**
 * Alterna claro/escuro. Os ícones trocam só por CSS (classe .dark), então o HTML
 * do servidor e do cliente é idêntico — sem erro de hidratação nem "pisca".
 */
export function ThemeToggle({ className }: { className?: string }) {
  const toggle = () => {
    const dark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
    } catch {
      // Navegação privada sem storage: o tema vale só para esta página.
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-full hover:bg-accent hover:text-accent-foreground",
        className,
      )}
    >
      <Sun className="size-5 dark:hidden" aria-hidden />
      <Moon className="hidden size-5 dark:block" aria-hidden />
      <span className="sr-only dark:hidden">Ativar modo escuro</span>
      <span className="sr-only hidden dark:inline">Ativar modo claro</span>
    </button>
  );
}
