import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck, ExternalLink } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { can } from "@/lib/auth/permissions";
import { dateFromSaleEnd, dateFromSaleStart } from "@/lib/catalog/pricing";
import { requirePermission } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { sumActiveReservations } from "@/lib/orders/format";
import { getCurrentStore } from "@/lib/store";
import { productImageUrl } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { centsToInput } from "@/lib/validation/catalog";
import { StockAdjustForm } from "../../estoque/_components/stock-adjust-form";
import { getCatalogOptions } from "../_components/catalog-options";
import { ImageManager } from "../_components/image-manager";
import { ProductForm } from "../_components/product-form";

export const metadata: Metadata = { title: "Editar produto" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const REASON_LABELS = {
  initial: "Estoque inicial",
  order_confirmed: "Pedido confirmado",
  order_cancelled: "Pedido cancelado (devolução)",
  adjustment: "Ajuste manual",
} as const;

export default async function EditProductPage({ params, searchParams }: Props) {
  const { role } = await requirePermission("catalog.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const [store, supabase, sp] = await Promise.all([getCurrentStore(), createClient(), searchParams]);
  const { data: product } = await supabase
    .from("products")
    .select(
      "id, name, slug, sku, description, category_id, price_cents, sale_price_cents, sale_starts_at, sale_ends_at, status, featured, low_stock_threshold, stock_quantity, product_images(id, storage_path, alt_text, position, created_at), product_subcategories(subcategory_id)",
    )
    .eq("id", id)
    .eq("store_id", store.id)
    .order("position", { referencedTable: "product_images" })
    .order("created_at", { referencedTable: "product_images" })
    .maybeSingle();
  if (!product) notFound();

  const [options, { data: movements }, { data: reservations }] = await Promise.all([
    getCatalogOptions(supabase, store.id),
    supabase
      .from("inventory_movements")
      .select("id, quantity_delta, stock_after, reason, note, order_id, created_at, orders(number)")
      .eq("product_id", id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("inventory_reservations")
      .select("quantity, expires_at")
      .eq("product_id", id)
      .eq("status", "active"),
  ]);

  const canManage = can(role, "catalog.manage");
  const canAdjust = can(role, "inventory.manage");
  // Reservas no prazo seguram unidades para pedidos ainda não confirmados.
  const reserved = sumActiveReservations(reservations ?? []);

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/produtos" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" /> Produtos
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-semibold">{product.name}</h1>
        {product.status === "active" && (
          <Link
            href={`/produtos/${product.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Ver na loja <ExternalLink className="size-3.5" />
          </Link>
        )}
      </div>

      {sp.novo === "1" && (
        <Alert>
          <CircleCheck />
          <AlertTitle>Produto cadastrado!</AlertTitle>
          <AlertDescription>
            Agora adicione as fotos. Ele só aparece na loja quando a situação for “À venda”.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-5">
          {canManage ? (
            <>
              <ImageManager
                storeId={store.id}
                productId={product.id}
                productName={product.name}
                images={product.product_images.map((img) => ({
                  id: img.id,
                  url: productImageUrl(img.storage_path),
                  alt: img.alt_text,
                }))}
              />
              <ProductForm
                productId={product.id}
                categories={options.categories}
                subcategories={options.subcategories}
                defaultValues={{
                  name: product.name,
                  slug: product.slug,
                  sku: product.sku ?? "",
                  description: product.description,
                  categoryId: product.category_id ?? "",
                  subcategoryIds: product.product_subcategories.map((s) => s.subcategory_id),
                  price: centsToInput(product.price_cents),
                  status: product.status,
                  featured: product.featured,
                  lowStockThreshold: product.low_stock_threshold,
                  initialStock: 0,
                  salePrice: product.sale_price_cents === null ? "" : centsToInput(product.sale_price_cents),
                  saleStart: dateFromSaleStart(product.sale_starts_at),
                  saleEnd: dateFromSaleEnd(product.sale_ends_at),
                }}
              />
            </>
          ) : (
            <p className="rounded-xl border bg-background p-5 text-sm text-muted-foreground">
              Você pode consultar este produto, mas só gerentes podem editá-lo.
            </p>
          )}
        </div>

        <aside className="flex flex-col gap-5">
          <section className="flex flex-col gap-4 rounded-xl border bg-background p-5" aria-labelledby="estoque-produto">
            <h2 id="estoque-produto" className="font-heading text-lg font-semibold">
              Estoque
            </h2>
            <dl className="grid grid-cols-3 gap-2 text-center">
              <Stat label="Físico" value={product.stock_quantity} />
              <Stat label="Reservado" value={reserved} />
              <Stat label="Disponível" value={Math.max(product.stock_quantity - reserved, 0)} highlight />
            </dl>
            {canAdjust && <StockAdjustForm productId={product.id} productName={product.name} />}
          </section>

          <section className="rounded-xl border bg-background p-5 text-sm" aria-labelledby="historico-estoque">
            <h2 id="historico-estoque" className="mb-3 font-heading text-lg font-semibold">
              Movimentações
            </h2>
            {!movements?.length ? (
              <p className="text-muted-foreground">Nenhuma movimentação ainda.</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {movements.map((m) => (
                  <li key={m.id} className="flex items-start justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {REASON_LABELS[m.reason]}
                        {m.orders?.number && (
                          <Link href={`/admin/pedidos/${m.orders.number}`} className="ml-1 text-primary hover:underline">
                            #{m.orders.number}
                          </Link>
                        )}
                      </p>
                      {m.note && <p className="text-muted-foreground">{m.note}</p>}
                      <p className="text-xs text-muted-foreground">{formatDateTime(m.created_at)}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className={m.quantity_delta > 0 ? "font-semibold text-emerald-600 dark:text-emerald-400" : "font-semibold text-destructive"}>
                        {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                      </p>
                      <p className="text-xs text-muted-foreground">fica {m.stock_after}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/60 px-2 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={highlight ? "text-2xl font-semibold text-primary" : "text-2xl font-semibold"}>{value}</dd>
    </div>
  );
}
