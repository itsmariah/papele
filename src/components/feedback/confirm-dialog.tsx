"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ConfirmOptions = {
  title: string;
  description?: React.ReactNode;
  /** Texto do botão de confirmar (padrão: "Confirmar"). */
  confirmLabel?: string;
  /** Texto do botão de voltar (padrão: "Cancelar"). */
  cancelLabel?: string;
  /** "destructive" pinta o botão de vermelho (remover, excluir, descartar). */
  tone?: "default" | "destructive";
};

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

/**
 * Diálogo de confirmação no visual do site, no lugar do `confirm()` do navegador.
 * Uso: `if (!(await confirm({ title: "Remover?" }))) return;`
 */
export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm precisa de <ConfirmProvider>.");
  return confirm;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const settle = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
  };

  const confirm = useCallback<Confirm>((next) => {
    resolver.current?.(false); // um diálogo por vez
    setOptions(next);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const destructive = options?.tone === "destructive";

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AlertDialog.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) settle(false); // Esc / fora / Cancelar
        }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="fixed inset-0 z-50 min-h-dvh bg-black/40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 flex w-[26rem] max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl border bg-background p-5 shadow-xl transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
            <div className="flex flex-col gap-1.5">
              <AlertDialog.Title className="font-heading text-lg font-semibold">{options?.title}</AlertDialog.Title>
              {options?.description && (
                <AlertDialog.Description className="text-sm text-muted-foreground">{options.description}</AlertDialog.Description>
              )}
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <AlertDialog.Close className={buttonVariants({ variant: "outline" })}>
                {options?.cancelLabel ?? "Cancelar"}
              </AlertDialog.Close>
              <button
                type="button"
                className={cn(buttonVariants({ variant: destructive ? "destructive" : "default" }))}
                onClick={() => {
                  settle(true);
                  setOpen(false);
                }}
              >
                {options?.confirmLabel ?? "Confirmar"}
              </button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </ConfirmContext.Provider>
  );
}
