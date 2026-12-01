"use client";

import { Toast } from "@base-ui/react/toast";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

const toastManager = Toast.createToastManager();

type NotifyOptions = {
  description?: string;
  /** "error" troca o ícone e é anunciado com prioridade (ex.: o "Desfazer" falhou). */
  tone?: "success" | "error";
  /** Mostra "Desfazer" no aviso; o aviso fecha ao clicar. */
  undo?: () => void | Promise<void>;
};

/**
 * Aviso rápido de sucesso no canto da tela (some sozinho). Com `undo`, fica mais
 * tempo na tela e ganha o botão "Desfazer". Erros continuam ao lado do campo/ação.
 */
export function notify(title: string, options: NotifyOptions = {}) {
  const id = toastManager.add({
    title,
    description: options.description,
    type: options.tone ?? "success",
    priority: options.tone === "error" ? "high" : "low",
    timeout: options.undo ? 8000 : 4000,
    actionProps: options.undo
      ? {
          children: "Desfazer",
          onClick: () => {
            toastManager.close(id);
            void options.undo?.();
          },
        }
      : undefined,
  });
  return id;
}

export function Toaster({ children }: { children: React.ReactNode }) {
  return (
    <Toast.Provider toastManager={toastManager} limit={3}>
      {children}
      <Toast.Portal>
        {/* No painel do celular, sobe acima da barra de navegação inferior. */}
        <Toast.Viewport className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[60] w-[calc(100vw-2rem)] sm:w-[22rem] md:bottom-6">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function ToastList() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      className="absolute right-0 bottom-0 w-full origin-bottom rounded-xl border bg-background text-foreground shadow-lg select-none [--gap:0.5rem] [--offset-y:calc(var(--toast-offset-y)*-1+calc(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))] [transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*0.5rem)))_scale(calc(max(0,1-(var(--toast-index)*0.05))))] [transition:transform_0.4s_cubic-bezier(0.22,1,0.36,1),opacity_0.4s] z-[calc(1000-var(--toast-index))] data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))] data-starting-style:[transform:translateY(150%)] data-ending-style:opacity-0 data-limited:opacity-0 [&[data-ending-style]:not([data-swipe-direction])]:[transform:translateY(150%)] data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))] data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]"
    >
      <Toast.Content className="flex items-center gap-3 py-3 pr-2 pl-4 transition-opacity data-behind:opacity-0 data-expanded:opacity-100">
        {toast.type === "error" ? (
          <AlertCircle className="size-5 shrink-0 text-destructive" aria-hidden />
        ) : (
          <CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <Toast.Title className="text-sm font-medium" />
          <Toast.Description className="text-xs text-muted-foreground" />
        </div>
        <Toast.Action className="shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-primary hover:bg-primary/10" />
        <Toast.Close aria-label="Fechar aviso" className="shrink-0 rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
          <X className="size-4" />
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ));
}
