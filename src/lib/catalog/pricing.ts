/**
 * Preço vigente com promoção. ESPELHO de public.current_price_cents() — o banco
 * é quem decide o preço cobrado (create_order); aqui é só para exibir.
 */
export type SaleFields = {
  price_cents: number;
  sale_price_cents: number | null;
  sale_starts_at: string | null;
  sale_ends_at: string | null;
};

export type Price = {
  /** O que o cliente paga agora. */
  priceCents: number;
  /** Preço "de" (riscado) quando há promoção vigente; senão null. */
  regularPriceCents: number | null;
  /** Fim da promoção vigente, se tiver. */
  saleEndsAt: string | null;
};

export function isSaleActive(p: SaleFields, now = Date.now()): boolean {
  return (
    p.sale_price_cents !== null &&
    (p.sale_starts_at === null || Date.parse(p.sale_starts_at) <= now) &&
    (p.sale_ends_at === null || Date.parse(p.sale_ends_at) > now)
  );
}

export function currentPrice(p: SaleFields, now = Date.now()): Price {
  return isSaleActive(p, now)
    ? { priceCents: p.sale_price_cents!, regularPriceCents: p.price_cents, saleEndsAt: p.sale_ends_at }
    : { priceCents: p.price_cents, regularPriceCents: null, saleEndsAt: null };
}

/** Colunas que todo select de produto precisa para calcular o preço. */
export const PRICE_COLUMNS = "price_cents, sale_price_cents, sale_starts_at, sale_ends_at";

// ---------------------------------------------------------------------------
// Datas do período (dia inteiro, no fuso da loja — Paraíba, UTC−3 sem horário
// de verão). O painel usa datas; o banco guarda instantes.
// ---------------------------------------------------------------------------
const STORE_OFFSET = "-03:00";
const DAY_MS = 24 * 60 * 60 * 1000;
const dateInStore = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }); // AAAA-MM-DD

/** "2026-11-20" → início do dia 20 na loja. */
export const saleStartFromDate = (date: string) => new Date(`${date}T00:00:00${STORE_OFFSET}`).toISOString();
/** "2026-11-30" → fim do dia 30 na loja (meia-noite do dia 1º). */
export const saleEndFromDate = (date: string) =>
  new Date(Date.parse(`${date}T00:00:00${STORE_OFFSET}`) + DAY_MS).toISOString();

/** Instante salvo → data para o campo do painel. */
export const dateFromSaleStart = (iso: string | null) => (iso ? dateInStore.format(new Date(iso)) : "");
export const dateFromSaleEnd = (iso: string | null) => (iso ? dateInStore.format(new Date(Date.parse(iso) - DAY_MS)) : "");
