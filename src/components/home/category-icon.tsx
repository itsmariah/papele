import {
  Backpack,
  BookOpen,
  Gift,
  Highlighter,
  NotebookPen,
  Paperclip,
  PenLine,
  Ruler,
  Scissors,
  Shapes,
  StickyNote,
  type LucideIcon,
} from "lucide-react";

/** Ícone por palavra-chave no slug da categoria; categorias novas caem em "Shapes". */
const RULES: [RegExp, LucideIcon][] = [
  [/caderno|agenda|bloco|fichario/, NotebookPen],
  [/caneta|lapis|lapiseira/, PenLine],
  [/marca|texto|colorir|pintura|arte/, Highlighter],
  [/escolar|mochila|estojo/, Backpack],
  [/escritorio|clipe|grampo|arquivo/, Paperclip],
  [/presente|embalagem|festa/, Gift],
  [/livro|leitura/, BookOpen],
  [/regua|geometria/, Ruler],
  [/tesoura|cola|corte/, Scissors],
  [/adesivo|post|nota/, StickyNote],
];

export function categoryIcon(slug: string): LucideIcon {
  return RULES.find(([re]) => re.test(slug))?.[1] ?? Shapes;
}

const TAPES = ["", "washi-mint", "washi-sky", "washi-pink"] as const;
/** Cor de fita washi alternada por posição, para a grade não ficar monótona. */
export const tapeFor = (index: number) => TAPES[index % TAPES.length];
