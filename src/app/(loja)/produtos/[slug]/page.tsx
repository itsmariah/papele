import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, Heart, MessageCircle, Store, Truck } from "lucide-react";
import { AvailabilityBadge, discountPercent, Price, ProductGrid, ProductGridSkeleton } from "@/components/catalog/product-card";
import { SectionTitle, Sparkle } from "@/components/decor/doodles";
import { Button } from "@/components/ui/button";
import { getUser } from "@/lib/auth/session";
import { catalogHref } from "@/lib/catalog/params";
import { getCachedProduct, getProduct, getRelatedProducts, type ProductDetail } from "@/lib/catalog/queries";
import { formatCents, formatDayMonth } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { AddToCart } from "./add-to-cart";
import { FavoriteButton } from "./favorite-button";
import { ProductGallery } from "./product-gallery";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const product = await getCachedProduct((await params).slug);
  if (!product) return { title: "Produto não encontrado" };
  const description = product.description.slice(0, 160) || `${product.name} — ${formatCents(product.priceCents)}`;
  return {
    title: product.name,
    description,
    openGraph: { title: product.name, description, images: product.image ? [product.image.url] : undefined },
  };
}

export default function ProductPage({ params }: { params: Params }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <Suspense fallback={<ProductSkeleton />}>
        <ProductContent params={params} />
      </Suspense>
    </div>
  );
}

async function ProductContent({ params }: { params: Params }) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const soldOut = product.availability === "out_of_stock";

  return (
    <>
      <Breadcrumb product={product} />

      <div className="mt-8 grid gap-10 md:grid-cols-2 md:gap-14">
        <div className="md:sticky md:top-24 md:self-start">
          <ProductGallery images={product.images} dimmed={soldOut} />
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2.5">
            {product.category && (
              <Link
                href={catalogHref({ category: product.category.slug })}
                className="sticker inline-flex w-fit -rotate-2 items-center gap-1 px-3 py-1 font-heading text-sm font-semibold transition-transform hover:rotate-0"
              >
                <Sparkle className="size-3" /> {product.category.name}
              </Link>
            )}
            <h1 className="font-heading text-3xl leading-tight font-semibold text-balance sm:text-4xl">{product.name}</h1>
            {product.sku && <p className="text-xs text-muted-foreground">Cód. {product.sku}</p>}
            {product.category && product.subcategories.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label="Características">
                {product.subcategories.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={catalogHref({ category: product.category!.slug, subs: [s.slug] })}
                      className="inline-flex min-h-7 items-center rounded-md border border-dashed px-2 text-xs font-medium text-muted-foreground hover:border-primary hover:text-primary"
                    >
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <Price
              priceCents={product.priceCents}
              regularPriceCents={product.regularPriceCents}
              tagClassName="py-1.5! pr-4! pl-7! text-3xl"
              className="[&>s]:text-base"
            />
            <AvailabilityBadge availability={product.availability} className="text-sm" />
          </div>
          {product.regularPriceCents !== null && (
            <p className="-mt-3 text-sm font-medium text-primary">
              Promoção: {discountPercent(product.priceCents, product.regularPriceCents)}% de desconto
              {/* O fim salvo é a meia-noite seguinte ao último dia. */}
              {product.saleEndsAt && ` · até ${formatDayMonth(new Date(Date.parse(product.saleEndsAt) - 1))}`}
            </p>
          )}

          {soldOut && (
            <p className="text-sm text-muted-foreground">
              Este produto está esgotado no momento. Favorite para encontrá-lo fácil quando voltar.
            </p>
          )}

          <AddToCart productId={product.id} soldOut={soldOut} />

          <div className="flex flex-wrap gap-3">
            <Suspense
              fallback={
                <Button variant="outline" size="lg" disabled>
                  <Heart /> Favoritar
                </Button>
              }
            >
              <Favorite productId={product.id} slug={product.slug} />
            </Suspense>
          </div>

          <ul className="grid gap-3 rounded-2xl border-2 border-dashed p-4 text-sm sm:grid-cols-3" aria-label="Como receber">
            {PERKS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-2.5 sm:flex-col sm:gap-1.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <Icon className="size-4" aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ul>

          {product.description && (
            <section className="paper-lines relative rounded-xl border py-5 pr-5 pl-16" aria-labelledby="descricao">
              <span className="washi washi-pink absolute -top-2.5 right-8 h-5 w-20 rotate-3" aria-hidden />
              <h2 id="descricao" className="font-heading text-lg leading-7 font-semibold text-primary">
                Descrição
              </h2>
              <p className="leading-7 whitespace-pre-line">{product.description}</p>
            </section>
          )}
        </div>
      </div>

      <Suspense fallback={<RelatedSkeleton />}>
        <Related product={product} />
      </Suspense>
    </>
  );
}

const PERKS = [
  { icon: Truck, title: "Entrega", text: "No seu bairro, frete na hora" },
  { icon: Store, title: "Retirada", text: "Busque na loja sem custo" },
  { icon: MessageCircle, title: "WhatsApp", text: "Pedido finalizado por lá" },
];

function Breadcrumb({ product }: { product: ProductDetail }) {
  return (
    <nav aria-label="Você está em" className="text-sm text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1">
        <li>
          <Link href="/produtos" className="hover:text-primary">
            Produtos
          </Link>
        </li>
        {product.category && (
          <>
            <ChevronRight className="size-3.5" aria-hidden />
            <li>
              <Link href={catalogHref({ category: product.category.slug })} className="hover:text-primary">
                {product.category.name}
              </Link>
            </li>
          </>
        )}
        <ChevronRight className="size-3.5" aria-hidden />
        <li aria-current="page" className="truncate text-foreground">
          {product.name}
        </li>
      </ol>
    </nav>
  );
}

/** Depende da sessão (cookies), por isso fica fora do conteúdo cacheado. */
async function Favorite({ productId, slug }: { productId: string; slug: string }) {
  const user = await getUser();
  if (!user) {
    return (
      <FavoriteButton
        productId={productId}
        initialFavorite={false}
        loginHref={`/login?next=${encodeURIComponent(`/produtos/${slug}`)}`}
      />
    );
  }
  const supabase = await createClient();
  const { data } = await supabase
    .from("favorites")
    .select("product_id")
    .eq("user_id", user.id)
    .eq("product_id", productId)
    .maybeSingle();
  return <FavoriteButton productId={productId} initialFavorite={Boolean(data)} loginHref={null} />;
}

async function Related({ product }: { product: ProductDetail }) {
  const related = await getRelatedProducts(product.id, product.categoryId);
  if (related.length === 0) return null;
  return (
    <section className="mt-20 flex flex-col gap-8">
      <SectionTitle
        eyebrow="Combina com"
        title={product.category ? `Mais em ${product.category.name}` : "Você também pode gostar"}
      />
      <ProductGrid products={related} />
    </section>
  );
}

function ProductSkeleton() {
  return (
    <div aria-busy="true" aria-label="Carregando produto">
      <div className="h-4 w-48 animate-pulse rounded bg-muted" />
      <div className="mt-6 grid gap-8 md:grid-cols-2 md:gap-12">
        <div className="aspect-square animate-pulse rounded-xl bg-muted" />
        <div className="flex flex-col gap-4">
          <div className="h-9 w-3/4 animate-pulse rounded bg-muted" />
          <div className="h-9 w-1/3 animate-pulse rounded bg-muted" />
          <div className="h-10 w-36 animate-pulse rounded-lg bg-muted" />
          <div className="h-24 w-full animate-pulse rounded bg-muted" />
        </div>
      </div>
    </div>
  );
}

function RelatedSkeleton() {
  return (
    <div className="mt-16 flex flex-col gap-6">
      <div className="h-7 w-56 animate-pulse rounded bg-muted" />
      <ProductGridSkeleton count={4} />
    </div>
  );
}
