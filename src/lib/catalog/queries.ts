import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { getServerEnv } from "@/lib/env.server";
import { getAvailableStock } from "@/lib/inventory";
import { createPublicClient, productImageUrl } from "@/lib/supabase/public";
import { PAGE_SIZE, toTsQuery, type CatalogFilters, type SortKey } from "./params";
import { currentPrice, PRICE_COLUMNS, type SaleFields } from "./pricing";

/**
 * Leituras públicas da vitrine, cacheadas com a tag "catalog".
 * Quem alterar produtos/categorias/estoque (painel, pedidos) deve chamar
 * `revalidateTag("catalog")` para a vitrine refletir a mudança na hora.
 *
 * Exceções, aplicadas pelas funções exportadas por cima do cache, a cada visita:
 *   - disponibilidade (selo "Esgotado"/"Últimas unidades"): estoque disponível
 *     AO VIVO (físico − reservas), numa única consulta por listagem;
 *   - preço: recalculado na hora a partir dos dados da promoção (início/fim).
 *
 * Preço e estoque exibidos aqui são informativos: carrinho e pedido sempre
 * recalculam no servidor (regra inegociável do projeto).
 */
export const CATALOG_TAG = "catalog";

export type Availability = "in_stock" | "low_stock" | "out_of_stock";

export type ProductImage = { url: string; alt: string };

export type ProductCard = {
  id: string;
  name: string;
  slug: string;
  /** Preço vigente (com promoção, se houver). */
  priceCents: number;
  /** Preço normal, riscado, quando há promoção vigente. */
  regularPriceCents: number | null;
  saleEndsAt: string | null;
  /** Dados crus do preço/promoção, para recalcular na hora (fora do cache). */
  pricing: SaleFields;
  availability: Availability;
  /** Limite de "últimas unidades", para recalcular a disponibilidade ao vivo. */
  lowStockThreshold: number;
  image: ProductImage | null;
};

export type ProductDetail = ProductCard & {
  description: string;
  sku: string | null;
  categoryId: string | null;
  category: { name: string; slug: string } | null;
  images: ProductImage[];
  subcategories: Subcategory[];
};

export type Category = { id: string; name: string; slug: string; description: string | null };
export type Subcategory = { id: string; categoryId: string; name: string; slug: string };

const CARD_COLUMNS =
  `id, name, slug, ${PRICE_COLUMNS}, stock_quantity, low_stock_threshold, product_images(storage_path, alt_text, position)` as const;

type RawImage = { storage_path: string; alt_text: string; position: number };
type RawCard = SaleFields & {
  id: string;
  name: string;
  slug: string;
  stock_quantity: number;
  low_stock_threshold: number;
  product_images: RawImage[];
};

function availabilityOf(stock: number, lowThreshold: number): Availability {
  if (stock <= 0) return "out_of_stock";
  if (stock <= lowThreshold) return "low_stock";
  return "in_stock";
}

function toImages(raw: RawImage[], productName: string): ProductImage[] {
  return [...raw]
    .sort((a, b) => a.position - b.position)
    .map((img) => ({ url: productImageUrl(img.storage_path), alt: img.alt_text || productName }));
}

function toCard(row: RawCard): ProductCard {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    ...currentPrice(row),
    pricing: {
      price_cents: row.price_cents,
      sale_price_cents: row.sale_price_cents,
      sale_starts_at: row.sale_starts_at,
      sale_ends_at: row.sale_ends_at,
    },
    availability: availabilityOf(row.stock_quantity, row.low_stock_threshold),
    lowStockThreshold: row.low_stock_threshold,
    image: toImages(row.product_images, row.name)[0] ?? null,
  };
}

/**
 * Aplica sobre o cache o que muda com o tempo (fora do cache, a cada requisição):
 *   - preço vigente: a promoção pode ter começado/terminado depois do cache;
 *   - disponibilidade: estoque físico − reservas de pedidos em aberto. Se a
 *     consulta falhar, mantém a do cache — o checkout revalida de qualquer jeito.
 */
async function withLiveData<T extends ProductCard>(items: T[]): Promise<T[]> {
  if (items.length === 0) return items;
  await connection();
  const now = Date.now();
  const priced = items.map((p) => ({ ...p, ...currentPrice(p.pricing, now) }));
  try {
    const available = await getAvailableStock(items.map((p) => p.id));
    // Fora do mapa = deixou de estar ativo depois do cache: trata como esgotado.
    return priced.map((p) => ({ ...p, availability: availabilityOf(available.get(p.id) ?? 0, p.lowStockThreshold) }));
  } catch (error) {
    console.error(error);
    return priced;
  }
}

function fail(what: string, error: { message: string }): never {
  throw new Error(`Falha ao carregar ${what}: ${error.message}`);
}

/** store_id resolvido no servidor a partir do STORE_SLUG (nunca do navegador). */
export async function getStoreId(): Promise<string> {
  "use cache";
  cacheLife("days");
  cacheTag("store");
  const { STORE_SLUG } = getServerEnv();
  const { data, error } = await createPublicClient()
    .from("stores")
    .select("id")
    .eq("slug", STORE_SLUG)
    .single();
  if (error || !data) throw new Error(`Loja "${STORE_SLUG}" não encontrada. Rodou o seed?`);
  return data.id;
}

/** Base de toda listagem pública: produtos ativos da loja, com a 1ª foto. */
function activeProducts(storeId: string, options?: { count?: boolean }) {
  return createPublicClient()
    .from("products")
    .select(CARD_COLUMNS, options?.count ? { count: "exact" } : undefined)
    .eq("store_id", storeId)
    .eq("status", "active")
    .order("position", { referencedTable: "product_images" })
    .limit(1, { referencedTable: "product_images" });
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const storeId = await getStoreId();
  const { data, error } = await createPublicClient()
    .from("categories")
    .select("id, name, slug, description")
    .eq("store_id", storeId)
    .eq("active", true)
    .order("position")
    .order("name");
  if (error) fail("as categorias", error);
  return data;
}

/** Subcategorias ativas da loja, na ordem definida pela equipe. */
export async function getSubcategories(): Promise<Subcategory[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const storeId = await getStoreId();
  const { data, error } = await createPublicClient()
    .from("subcategories")
    .select("id, category_id, name, slug")
    .eq("store_id", storeId)
    .eq("active", true)
    .order("position")
    .order("name");
  if (error) fail("as subcategorias", error);
  return data.map((s) => ({ id: s.id, categoryId: s.category_id, name: s.name, slug: s.slug }));
}

const SORTS: Record<SortKey, { column: string; ascending: boolean }[]> = {
  destaques: [
    { column: "featured", ascending: false },
    { column: "created_at", ascending: false },
  ],
  novidades: [{ column: "created_at", ascending: false }],
  // Campo calculado no banco: ordena pelo preço com promoção (no momento do cache).
  "menor-preco": [{ column: "current_price_cents", ascending: true }],
  "maior-preco": [{ column: "current_price_cents", ascending: false }],
  "a-z": [{ column: "name", ascending: true }],
};

export type ProductList = {
  items: ProductCard[];
  total: number;
  pageCount: number;
  /** Categoria pedida na URL, se existir e estiver ativa. */
  category: Category | null;
  /** Subcategorias da categoria atual (para os filtros) e as que estão aplicadas. */
  subcategories: Subcategory[];
  activeSubs: string[];
  /** A URL pediu uma categoria que não existe (ou foi desativada). */
  unknownCategory: boolean;
};

export async function listProducts(filters: CatalogFilters): Promise<ProductList> {
  const result = await listProductsCached(filters);
  return { ...result, items: await withLiveData(result.items) };
}

async function listProductsCached(filters: CatalogFilters): Promise<ProductList> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  let category: Category | null = null;
  if (filters.category) {
    category = (await getCategories()).find((c) => c.slug === filters.category) ?? null;
    if (!category) {
      return { items: [], total: 0, pageCount: 0, category: null, subcategories: [], activeSubs: [], unknownCategory: true };
    }
  }

  const subcategories = category ? (await getSubcategories()).filter((s) => s.categoryId === category.id) : [];
  // Slugs desconhecidos (subcategoria removida, URL editada) são simplesmente ignorados.
  const active = subcategories.filter((s) => filters.subs.includes(s.slug));

  let query = activeProducts(await getStoreId(), { count: true });
  if (category) query = query.eq("category_id", category.id);
  // Precisa ter TODAS as subcategorias selecionadas.
  if (active.length) query = query.contains("subcategory_ids", active.map((s) => s.id));

  const tsQuery = toTsQuery(filters.q);
  if (tsQuery) query = query.textSearch("search_vector", tsQuery, { config: "portuguese" });

  for (const { column, ascending } of SORTS[filters.sort]) query = query.order(column, { ascending });
  query = query.order("id"); // desempate estável para a paginação

  const from = (filters.page - 1) * PAGE_SIZE;
  const { data, error, count } = await query.range(from, from + PAGE_SIZE - 1);

  // PGRST103: página além do fim da lista — tratada como página vazia.
  const activeSubs = active.map((s) => s.slug);
  if (error?.code === "PGRST103") {
    return { items: [], total: 0, pageCount: 0, category, subcategories, activeSubs, unknownCategory: false };
  }
  if (error) fail("os produtos", error);

  const total = count ?? 0;
  return {
    items: data.map(toCard),
    total,
    pageCount: Math.ceil(total / PAGE_SIZE),
    category,
    subcategories,
    activeSubs,
    unknownCategory: false,
  };
}

export async function getFeaturedProducts(limit = 8): Promise<ProductCard[]> {
  return withLiveData(await getFeaturedProductsCached(limit));
}

async function getFeaturedProductsCached(limit: number): Promise<ProductCard[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const { data, error } = await activeProducts(await getStoreId())
    .eq("featured", true)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) fail("os destaques", error);
  return data.map(toCard);
}

export async function getNewestProducts(limit = 8): Promise<ProductCard[]> {
  return withLiveData(await getNewestProductsCached(limit));
}

async function getNewestProductsCached(limit: number): Promise<ProductCard[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const { data, error } = await activeProducts(await getStoreId())
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) fail("as novidades", error);
  return data.map(toCard);
}

export async function getProduct(slug: string): Promise<ProductDetail | null> {
  const product = await getCachedProduct(slug);
  return product && (await withLiveData([product]))[0];
}

/** Sem a disponibilidade ao vivo: para metadados (título, descrição), que não mostram estoque. */
export async function getCachedProduct(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  if (!/^[a-z0-9-]{1,200}$/.test(slug)) return null;

  const storeId = await getStoreId();
  const { data, error } = await createPublicClient()
    .from("products")
    .select(
      `id, name, slug, description, sku, ${PRICE_COLUMNS}, stock_quantity, low_stock_threshold, category_id, subcategory_ids, categories(name, slug), product_images(storage_path, alt_text, position)` as const,
    )
    .eq("store_id", storeId)
    .eq("status", "active")
    .eq("slug", slug)
    .maybeSingle();
  if (error) fail("o produto", error);
  if (!data) return null;

  const images = toImages(data.product_images, data.name);
  const subcategoryIds = new Set(data.subcategory_ids);
  const subcategories = subcategoryIds.size ? (await getSubcategories()).filter((s) => subcategoryIds.has(s.id)) : [];
  return {
    ...toCard(data),
    image: images[0] ?? null,
    images,
    description: data.description,
    sku: data.sku,
    categoryId: data.category_id,
    category: data.categories,
    subcategories,
  };
}

/** Outros produtos da mesma categoria (ou novidades, se o produto não tiver categoria). */
export async function getRelatedProducts(
  productId: string,
  categoryId: string | null,
  limit = 4,
): Promise<ProductCard[]> {
  return withLiveData(await getRelatedProductsCached(productId, categoryId, limit));
}

async function getRelatedProductsCached(productId: string, categoryId: string | null, limit: number): Promise<ProductCard[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  let query = activeProducts(await getStoreId()).neq("id", productId);
  if (categoryId) query = query.eq("category_id", categoryId);
  const { data, error } = await query
    .order("featured", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) fail("os produtos relacionados", error);
  return data.map(toCard);
}
