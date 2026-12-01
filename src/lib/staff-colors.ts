/**
 * Tons pastel para diferenciar as pessoas da equipe (Equipe e Escala de folgas).
 * A cor de cada pessoa vem da ordem de entrada na equipe: é estável e não se
 * repete até o tamanho da paleta. As classes ficam literais para o Tailwind achá-las.
 */
export const STAFF_COLORS = [
  { className: "border-rose-200 bg-rose-100 text-rose-900 dark:border-rose-400/30 dark:bg-rose-400/15 dark:text-rose-100", bg: "#ffe4e6", text: "#881337" },
  { className: "border-sky-200 bg-sky-100 text-sky-900 dark:border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-100", bg: "#e0f2fe", text: "#0c4a6e" },
  { className: "border-amber-200 bg-amber-100 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-100", bg: "#fef3c7", text: "#78350f" },
  { className: "border-emerald-200 bg-emerald-100 text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-100", bg: "#d1fae5", text: "#064e3b" },
  { className: "border-violet-200 bg-violet-100 text-violet-900 dark:border-violet-400/30 dark:bg-violet-400/15 dark:text-violet-100", bg: "#ede9fe", text: "#4c1d95" },
  { className: "border-orange-200 bg-orange-100 text-orange-900 dark:border-orange-400/30 dark:bg-orange-400/15 dark:text-orange-100", bg: "#ffedd5", text: "#7c2d12" },
  { className: "border-teal-200 bg-teal-100 text-teal-900 dark:border-teal-400/30 dark:bg-teal-400/15 dark:text-teal-100", bg: "#ccfbf1", text: "#134e4a" },
  { className: "border-fuchsia-200 bg-fuchsia-100 text-fuchsia-900 dark:border-fuchsia-400/30 dark:bg-fuchsia-400/15 dark:text-fuchsia-100", bg: "#fae8ff", text: "#701a75" },
  { className: "border-lime-200 bg-lime-100 text-lime-900 dark:border-lime-400/30 dark:bg-lime-400/15 dark:text-lime-100", bg: "#ecfccb", text: "#365314" },
  { className: "border-indigo-200 bg-indigo-100 text-indigo-900 dark:border-indigo-400/30 dark:bg-indigo-400/15 dark:text-indigo-100", bg: "#e0e7ff", text: "#312e81" },
  { className: "border-yellow-200 bg-yellow-100 text-yellow-900 dark:border-yellow-400/30 dark:bg-yellow-400/15 dark:text-yellow-100", bg: "#fef9c3", text: "#713f12" },
  { className: "border-cyan-200 bg-cyan-100 text-cyan-900 dark:border-cyan-400/30 dark:bg-cyan-400/15 dark:text-cyan-100", bg: "#cffafe", text: "#164e63" },
] as const;

export type StaffColorMap = Record<string, number>;

/** Índice de cor por pessoa, pela ordem de entrada na equipe (desempate pelo id). */
export function staffColorMap(members: { userId: string; createdAt: string }[]): StaffColorMap {
  const ordered = [...members].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.userId.localeCompare(b.userId));
  return Object.fromEntries(ordered.map((m, i) => [m.userId, i % STAFF_COLORS.length]));
}

export const staffColor = (colors: StaffColorMap, userId: string) => STAFF_COLORS[colors[userId] ?? 0];
