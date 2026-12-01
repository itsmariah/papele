"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BellOff, X } from "lucide-react";
import type { OrdersPulse } from "@/app/api/admin/pedidos/pulso/route";
import { cn } from "@/lib/utils";

const POLL_MS = 20_000;
const SOUND_KEY = "papele:admin:order-sound";
const TITLE_PREFIX = /^\(\d+\)\s/;

/**
 * Acompanha os pedidos enquanto o painel está aberto: consulta a cada 20 s (e ao
 * voltar para a aba), atualiza a lista quando algo muda e avisa de pedido novo.
 */
export function useOrdersPulse(enabled: boolean) {
  const router = useRouter();
  const pathname = usePathname();
  const [pulse, setPulse] = useState<OrdersPulse | null>(null);
  const [newOrder, setNewOrder] = useState<number | null>(null);
  const last = useRef<OrdersPulse | null>(null);
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const check = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/pedidos/pulso", { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as OrdersPulse;
      const prev = last.current;
      last.current = next;
      setPulse(next);
      if (!prev) return;

      const arrived = next.latestNumber !== null && (prev.latestNumber === null || next.latestNumber > prev.latestNumber);
      if (arrived) {
        setNewOrder(next.latestNumber);
        if (readSoundPref()) playChime();
      }
      // Telas que listam pedidos se atualizam sozinhas.
      const path = pathRef.current;
      if ((arrived || next.awaiting !== prev.awaiting) && (path === "/admin" || path === "/admin/pedidos")) router.refresh();
    } catch {
      // Sem rede: tenta de novo na próxima rodada.
    }
  }, [router]);

  useEffect(() => {
    if (!enabled) return;
    const first = setTimeout(check, 0);
    const timer = setInterval(() => document.visibilityState === "visible" && void check(), POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, check]);

  // "(2) Pedidos | Papelê" na aba do navegador enquanto houver pedido aguardando.
  const awaiting = pulse?.awaiting ?? 0;
  useEffect(() => {
    if (!enabled) return;
    const apply = () => {
      const base = document.title.replace(TITLE_PREFIX, "");
      const next = awaiting > 0 ? `(${awaiting}) ${base}` : base;
      if (document.title !== next) document.title = next;
    };
    apply();
    // O Next troca o título a cada navegação: reaplica quando o <title> muda.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => {
      observer.disconnect();
      document.title = document.title.replace(TITLE_PREFIX, "");
    };
  }, [enabled, awaiting, pathname]);

  return { awaiting, newOrder, dismissNewOrder: () => setNewOrder(null) };
}

/** Aviso flutuante de pedido novo (some ao abrir o pedido ou fechar). */
export function NewOrderNotice({ number, onDismiss }: { number: number | null; onDismiss: () => void }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-4 z-50 flex justify-end md:bottom-4 md:left-auto">
      {number !== null && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-primary/30 bg-background py-2 pr-2 pl-4 shadow-lg animate-in fade-in slide-in-from-bottom-2">
          <Bell className="size-4 text-primary" aria-hidden />
          <span className="text-sm font-medium">Novo pedido #{number}</span>
          <Link
            href={`/admin/pedidos/${number}`}
            onClick={onDismiss}
            className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Abrir
          </Link>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fechar aviso"
            className="rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/** Liga/desliga o som de pedido novo (preferência salva neste aparelho). */
export function OrderSoundToggle({ className }: { className?: string }) {
  const on = useSyncExternalStore(subscribeSound, readSoundPref, () => false);
  const toggle = () => {
    const next = !on;
    localStorage.setItem(SOUND_KEY, next ? "1" : "0");
    window.dispatchEvent(new Event(SOUND_KEY));
    if (next) playChime(); // o clique libera o áudio no navegador e serve de amostra
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      className={cn(
        "flex items-center gap-2 rounded-lg px-3 py-2 text-sm whitespace-nowrap text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        className,
      )}
    >
      {on ? <Bell className="size-4" /> : <BellOff className="size-4" />}
      Som de pedido novo: {on ? "ligado" : "desligado"}
    </button>
  );
}

function readSoundPref() {
  try {
    return localStorage.getItem(SOUND_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribeSound(callback: () => void) {
  window.addEventListener(SOUND_KEY, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(SOUND_KEY, callback);
    window.removeEventListener("storage", callback);
  };
}

let audio: AudioContext | null = null;

/** Duas notas curtas (sem arquivo de áudio). */
function playChime() {
  try {
    audio ??= new AudioContext();
    const start = audio.currentTime;
    for (const [i, freq] of [880, 1320].entries()) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = start + i * 0.18;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    }
  } catch {
    // Navegador sem Web Audio: segue sem som.
  }
}
