"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { ArrowUp } from "lucide-react";

const SIZE = 48; // px (size-12)
const MARGIN = 16; // distância mínima das bordas da tela
const SHOW_AFTER = 400; // px rolados até o botão aparecer
const DRAG_THRESHOLD = 6; // px: abaixo disso é toque/clique, não arraste
const STORAGE_KEY = "papele:back-to-top";

/** Lado da tela + altura como fração (0 = topo, 1 = rodapé): vale para qualquer tamanho de tela. */
type Spot = { side: "left" | "right"; y: number };
const DEFAULT_SPOT: Spot = { side: "right", y: 1 };

function loadSpot(): Spot {
  if (typeof window === "undefined") return DEFAULT_SPOT;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if ((saved?.side === "left" || saved?.side === "right") && typeof saved.y === "number") {
      return { side: saved.side, y: clamp(saved.y, 0, 1) };
    }
  } catch {
    // Sem storage (navegação privada) ou valor inválido: usa a posição padrão.
  }
  return DEFAULT_SPOT;
}

function saveSpot(spot: Spot) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(spot));
  } catch {
    // A posição vale só para esta visita.
  }
}

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

function subscribe(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}
// clientWidth/Height: área visível sem a barra de rolagem.
const getWidth = () => document.documentElement.clientWidth;
const getHeight = () => document.documentElement.clientHeight;
const getScrolled = () => window.scrollY > SHOW_AFTER;
/** Quanto da página já foi rolado (0 a 1), arredondado para evitar renders à toa. */
const getProgress = () => {
  const max = document.documentElement.scrollHeight - getHeight();
  return max > 0 ? Math.round(clamp(window.scrollY / max, 0, 1) * 200) / 200 : 0;
};
const getZero = () => 0;

// Anel de progresso dentro do botão.
const RING_RADIUS = 20;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const getFalse = () => false;

/**
 * "Voltar ao topo" flutuante. Dá para arrastar e soltar (no celular, para não
 * cobrir nada importante): ao soltar, gruda na lateral mais próxima e a posição
 * fica salva neste aparelho.
 */
export function BackToTop() {
  const width = useSyncExternalStore(subscribe, getWidth, getZero);
  const height = useSyncExternalStore(subscribe, getHeight, getZero);
  const scrolled = useSyncExternalStore(subscribe, getScrolled, getFalse);
  const progress = useSyncExternalStore(subscribe, getProgress, getZero);

  const [spot, setSpot] = useState<Spot>(loadSpot);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ id: number; startX: number; startY: number; x: number; y: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);

  if (!width || !height) return null; // servidor e 1º render: sem medidas da tela ainda

  const maxX = width - SIZE - MARGIN;
  const maxY = height - SIZE - MARGIN;
  const restX = spot.side === "left" ? MARGIN : maxX;
  const restY = MARGIN + spot.y * Math.max(maxY - MARGIN, 0);
  const x = dragPos?.x ?? restX;
  const y = dragPos?.y ?? restY;

  const finishDrag = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved || !dragPos) return;
    skipClick.current = true;
    const next: Spot = {
      side: dragPos.x + SIZE / 2 < width / 2 ? "left" : "right",
      y: maxY > MARGIN ? clamp((dragPos.y - MARGIN) / (maxY - MARGIN), 0, 1) : 1,
    };
    setSpot(next);
    setDragPos(null);
    saveSpot(next);
  };

  return (
    <button
      type="button"
      aria-label="Voltar ao topo"
      title="Voltar ao topo (arraste para mudar de lugar)"
      tabIndex={scrolled ? 0 : -1}
      aria-hidden={!scrolled}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        skipClick.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x, y, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.startX;
        const dy = e.clientY - d.startY;
        if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        d.moved = true;
        setDragPos({ x: clamp(d.x + dx, MARGIN, maxX), y: clamp(d.y + dy, MARGIN, maxY) });
      }}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onClick={() => {
        if (skipClick.current) {
          skipClick.current = false;
          return;
        }
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      }}
      style={{
        left: x,
        top: y,
        transition: dragPos
          ? "opacity 200ms, visibility 200ms"
          : "opacity 200ms, visibility 200ms, left 250ms ease-out, top 250ms ease-out, scale 150ms",
      }}
      className={[
        "fixed z-40 flex size-12 touch-none items-center justify-center rounded-full select-none",
        "bg-primary text-primary-foreground",
        // Recorte de "adesivo" (como .sticker) + sombra de papel.
        "shadow-[0_0_0_3px_var(--card),0_8px_16px_-6px_oklch(0_0_0/45%)]",
        "hover:scale-105 active:scale-95",
        dragPos ? "scale-110 cursor-grabbing" : "cursor-grab",
        scrolled ? "visible opacity-100" : "pointer-events-none invisible opacity-0",
      ].join(" ")}
    >
      {/* Indicador de rolagem: o anel se completa ao chegar no fim da página. */}
      <svg viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="24" cy="24" r={RING_RADIUS} fill="none" stroke="currentColor" strokeOpacity={0.25} strokeWidth={3} />
        <circle
          cx="24"
          cy="24"
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH * (1 - progress)}
          className="transition-[stroke-dashoffset] duration-150 ease-out"
        />
      </svg>
      <ArrowUp className="size-5" strokeWidth={2.5} aria-hidden />
    </button>
  );
}
