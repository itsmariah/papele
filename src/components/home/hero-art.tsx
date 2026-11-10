import { Check } from "lucide-react";

/**
 * Ilustração decorativa do hero, feita só com CSS/SVG (sem imagens para baixar).
 * Inteira aria-hidden: o conteúdo real da página está no texto ao lado.
 */
export function HeroArt() {
  return (
    <div className="relative mx-auto aspect-[4/3.6] w-full max-w-md select-none sm:max-w-lg" aria-hidden>
      {/* Folha de caderno */}
      <div className="paper-lines absolute inset-x-[8%] top-[6%] bottom-[8%] -rotate-3 rounded-lg border pt-10 pr-6 pl-14 shadow-xl shadow-foreground/10">
        <span className="washi absolute -top-3 left-6 w-24 -rotate-6" />
        <span className="washi washi-mint absolute -top-2 right-8 w-20 rotate-[8deg]" />
        <p className="font-heading text-xl font-semibold text-primary sm:text-2xl">Lista de material</p>
        <ul className="mt-2 space-y-[0.36rem] font-heading text-base text-foreground/80 sm:text-lg">
          {["Caderno 10 matérias", "Canetas coloridas", "Marca-texto", "Lápis e borracha", "Agenda"].map((item, i) => (
            <li key={item} className="flex items-center gap-2 leading-7">
              <span
                className={`flex size-5 shrink-0 items-center justify-center rounded border-2 ${i < 3 ? "border-primary bg-primary text-primary-foreground" : "border-foreground/30"}`}
              >
                {i < 3 && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <span className={i < 3 ? "line-through decoration-primary/60 decoration-2" : ""}>{item}</span>
            </li>
          ))}
        </ul>
        <Clip className="absolute -top-5 right-[38%] h-14 w-6 text-muted-foreground/70" />
      </div>

      {/* Post-it */}
      <div
        className="sticky-note animate-float absolute right-0 bottom-[2%] w-36 rounded-sm p-3 font-heading text-sm leading-snug sm:w-40 sm:text-base"
        style={{ "--tilt": "6deg" } as React.CSSProperties}
      >
        Pediu hoje?
        <br />
        A gente separa e avisa no WhatsApp ✓
      </div>

      {/* Lápis */}
      <Pencil
        className="animate-float absolute top-[2%] -left-[2%] w-40 sm:w-48"
        style={{ "--tilt": "-28deg", animationDelay: "1.2s" } as React.CSSProperties}
      />

      {/* Rabiscos */}
      <Star className="absolute top-[14%] right-[2%] size-7 text-tape-yellow" />
      <Star className="absolute bottom-[30%] left-[1%] size-5 text-primary/60" />
    </div>
  );
}

function Pencil({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 200 28" className={className} style={style}>
      <rect x="22" y="4" width="140" height="20" rx="2" className="fill-tape-yellow" />
      <rect x="22" y="4" width="140" height="6.6" className="fill-white/35" />
      <rect x="162" y="4" width="14" height="20" className="fill-muted-foreground/60" />
      <rect x="176" y="4" width="16" height="20" rx="4" className="fill-tape-pink" />
      <path d="M22 4 L2 14 L22 24 Z" className="fill-[oklch(0.85_0.05_70)]" />
      <path d="M8 11 L2 14 L8 17 Z" className="fill-foreground/80" />
    </svg>
  );
}

function Clip({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 60" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className={className}>
      <path d="M17 18 V46 a5 5 0 0 1 -10 0 V12 a7 7 0 0 1 14 0 V42" />
    </svg>
  );
}

function Star({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2 13.8 9.2 21 12l-7.2 2.8L12 22l-1.8-7.2L3 12l7.2-2.8z" />
    </svg>
  );
}
