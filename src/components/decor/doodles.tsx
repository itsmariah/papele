import { cn } from "@/lib/utils";

/**
 * Rabiscos "feitos à mão" (SVG inline, cor = currentColor). Sempre decorativos (aria-hidden).
 */
type DoodleProps = { className?: string; style?: React.CSSProperties };

/** Sublinhado ondulado de caneta. */
export function Squiggle({ className, style }: DoodleProps) {
  return (
    <svg viewBox="0 0 120 12" fill="none" preserveAspectRatio="none" className={className} style={style} aria-hidden>
      <path
        d="M2 8 C 12 2, 20 2, 28 7 S 46 12, 56 6 S 76 1, 86 6 S 106 11, 118 4"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Brilho de quatro pontas. */
export function Sparkle({ className, style }: DoodleProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} style={style} aria-hidden>
      <path d="M12 1.5 13.9 9.6 22 12l-8.1 2.4L12 22.5l-1.9-8.1L2 12l8.1-2.4z" />
    </svg>
  );
}

/** Seta curvinha desenhada (aponta para a direita/baixo). */
export function CurlyArrow({ className, style }: DoodleProps) {
  return (
    <svg viewBox="0 0 80 50" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden>
      <path d="M4 10 C 20 2, 34 6, 34 18 C 34 28, 22 30, 22 22 C 22 12, 44 10, 56 22 C 62 28, 66 34, 70 42" />
      <path d="M60 40 L70 43 L72 32" />
    </svg>
  );
}

/** Coraçãozinho de contorno. */
export function DoodleHeart({ className, style }: DoodleProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden>
      <path d="M12 20s-7-4.5-8.6-9A4.6 4.6 0 0 1 12 7.3a4.6 4.6 0 0 1 8.6 3.7C19 15.5 12 20 12 20Z" />
    </svg>
  );
}

/** Borda de papel rasgado; pinte com `fill-*` na cor do bloco de baixo. */
export function TornEdge({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 24" preserveAspectRatio="none" className={cn("block h-4 w-full sm:h-5", className)} aria-hidden>
      <path d="M0 24V14l18-6 22 7 26-9 20 8 30-10 18 9 24-7 28 8 20-9 26 6 22-8 30 10 24-7 18 6 28-9 22 8 26-6 20 9 30-10 24 7 22-8 26 9 18-6 28 8 22-9 24 7 30-8 20 9 26-7 22 6 28-9 24 8 18-7 30 9 22-8 26 7 20-9 28 8 24-6 22 9 30-8 18 7 26-9 24 8 22-6 28 7 20-8 26 9 22-7 24 6 30-9 18 8 28-7 22 9 26-8 24 7 20-6 28 9 30-8 22 7z" />
    </svg>
  );
}

/** Título de seção com sublinhado ondulado e chamada opcional acima. */
export function SectionTitle({
  id,
  title,
  subtitle,
  eyebrow,
  className,
}: {
  id?: string;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      {eyebrow && (
        <p className="mb-1 inline-flex items-center gap-1.5 font-heading text-sm font-medium text-primary">
          <Sparkle className="size-3.5" /> {eyebrow}
        </p>
      )}
      <h2 id={id} className="font-heading text-3xl font-semibold sm:text-4xl">
        <span className="relative inline-block">
          {title}
          <Squiggle className="absolute -bottom-2 left-0 h-2.5 w-full text-primary/70" />
        </span>
      </h2>
      {subtitle && <p className="mt-4 text-muted-foreground">{subtitle}</p>}
    </div>
  );
}
