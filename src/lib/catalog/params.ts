/**
 * Filtros do catálogo vindos da URL (/produtos?busca=&categoria=&ordem=&pagina=).
 * Sem dependências de servidor: também é usado por componentes de cliente.
 */

export const SORT_OPTIONS = {
  destaques: "Destaques",
  novidades: "Novidades",
  "menor-preco": "Menor preço",
  "maior-preco": "Maior preço",
  "a-z": "Nome (A–Z)",
} as const;
export type SortKey = keyof typeof SORT_OPTIONS;
export const DEFAULT_SORT: SortKey = "destaques";

export const PAGE_SIZE = 24;
const MAX_QUERY_LENGTH = 80;
const MAX_PAGE = 500;

export type CatalogFilters = {
  q: string;
  category: string | null;
  sort: SortKey;
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Normaliza valores arbitrários da URL; nada aqui confia no navegador. */
export function parseCatalogParams(sp: SearchParams): CatalogFilters {
  const q = (first(sp.busca) ?? "").trim().replace(/\s+/g, " ").slice(0, MAX_QUERY_LENGTH);
  const category = first(sp.categoria);
  const sort = first(sp.ordem);
  const page = Number.parseInt(first(sp.pagina) ?? "1", 10);
  return {
    q,
    category: category && /^[a-z0-9-]{1,80}$/.test(category) ? category : null,
    sort: sort && sort in SORT_OPTIONS ? (sort as SortKey) : DEFAULT_SORT,
    page: Number.isFinite(page) && page >= 1 ? Math.min(page, MAX_PAGE) : 1,
  };
}

/** Monta a URL do catálogo omitindo valores padrão. */
export function catalogHref(filters: Partial<CatalogFilters>) {
  const params = new URLSearchParams();
  if (filters.q) params.set("busca", filters.q);
  if (filters.category) params.set("categoria", filters.category);
  if (filters.sort && filters.sort !== DEFAULT_SORT) params.set("ordem", filters.sort);
  if (filters.page && filters.page > 1) params.set("pagina", String(filters.page));
  const qs = params.toString();
  return qs ? `/produtos?${qs}` : "/produtos";
}

/**
 * Converte o texto digitado num tsquery seguro: remove acentos e símbolos e
 * faz busca por prefixo em cada termo ("cader azul" → "cader:* & azul:*").
 * Retorna `null` se não sobrar nenhum termo.
 */
export function toTsQuery(q: string): string | null {
  const terms = q
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .slice(0, 8);
  return terms.length ? terms.map((t) => `${t}:*`).join(" & ") : null;
}
