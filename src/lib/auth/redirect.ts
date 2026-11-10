/**
 * Aceita somente caminhos internos para o parâmetro `next`, evitando
 * open redirect (ex.: `//site-malicioso.com` ou `https://...`).
 */
export function safeNext(next: unknown, fallback = "/conta"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
