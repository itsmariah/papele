import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ImageOff } from "lucide-react";
import { formatCents } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Availability, ProductCard as Product, ProductImage } from "@/lib/catalog/queries";

const AVAILABILITY: Record<Availability, { label: string; className: string }> = {
  in_stock: {
    label: "Disponível",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/25",
  },
  low_stock: {
    label: "Últimas unidades",
    className: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/25",
  },
  out_of_stock: { label: "Esgotado", className: "bg-muted text-muted-foreground ring-border" },
};

export function AvailabilityBadge({ availability, className }: { availability: Availability; className?: string }) {
  const { label, className: tone } = AVAILABILITY[availability];
  return (
    <span
      className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", tone, className)}
    >
      {label}
    </span>
  );
}

/** Foto quadrada do produto, ou um marcador neutro quando ainda não há foto. */
export function ProductPhoto({
  image,
  sizes,
  priority,
  dimmed,
  className,
}: {
  image: ProductImage | null;
  sizes: string;
  priority?: boolean;
  dimmed?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative aspect-square w-full overflow-hidden rounded-xl bg-muted", className)}>
      {image ? (
        <Image
          src={image.url}
          alt={image.alt}
          fill
          sizes={sizes}
          preload={priority}
          className={cn(
            "object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]",
            dimmed && "opacity-55 grayscale",
          )}
        />
      ) : (
        <div className="paper-grid flex size-full items-center justify-center text-muted-foreground">
          <ImageOff className="size-8" aria-hidden />
          <span className="sr-only">Produto sem foto</span>
        </div>
      )}
    </div>
  );
}

/** Percentual de desconto arredondado para baixo (nunca promete mais do que dá). */
export const discountPercent = (price: number, regular: number) => Math.floor((1 - price / regular) * 100);

/** Preço com promoção: "de" riscado acima da etiqueta "por". */
export function Price({
  priceCents,
  regularPriceCents,
  className,
  tagClassName,
}: {
  priceCents: number;
  regularPriceCents: number | null;
  className?: string;
  tagClassName?: string;
}) {
  return (
    <span className={cn("flex min-w-0 flex-col items-start gap-0.5", className)}>
      {regularPriceCents !== null && (
        <s className="text-xs text-muted-foreground decoration-primary/70">
          <span className="sr-only">Preço normal: </span>
          {formatCents(regularPriceCents)}
        </s>
      )}
      <span className={cn("price-tag font-heading font-semibold", tagClassName)}>
        {regularPriceCents !== null && <span className="sr-only">Na promoção: </span>}
        {formatCents(priceCents)}
      </span>
    </span>
  );
}

/** Card "recortado" de papel: foto, nome e etiqueta de preço. Estoque aparece como adesivo/carimbo. */
export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const soldOut = product.availability === "out_of_stock";
  const low = product.availability === "low_stock";
  const onSale = product.regularPriceCents !== null;
  return (
    <Link
      href={`/produtos/${product.slug}`}
      className="group relative flex w-full flex-col gap-3 rounded-2xl bg-card p-2 pb-3 ring-1 ring-border outline-none transition duration-300 ease-out hover:-translate-y-1 hover:-rotate-[0.6deg] hover:shadow-[0_20px_32px_-20px_oklch(0_0_0/45%)] hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="relative">
        <ProductPhoto
          image={product.image}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          priority={priority}
          dimmed={soldOut}
        />
        {onSale && !soldOut && (
          <span className="sticker absolute -top-2 -left-1.5 -rotate-6 bg-primary px-2.5 py-1 font-heading text-[11px] font-semibold text-primary-foreground sm:text-xs">
            <span aria-hidden>-{discountPercent(product.priceCents, product.regularPriceCents!)}%</span>
            <span className="sr-only">{discountPercent(product.priceCents, product.regularPriceCents!)}% de desconto</span>
          </span>
        )}
        {low && (
          <span className="sticker absolute -top-2 -right-1.5 rotate-6 px-2.5 py-1 font-heading text-[11px] font-semibold sm:text-xs">
            Últimas unidades!
          </span>
        )}
        {soldOut && (
          <span className="stamp absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 px-3 py-0.5 font-heading text-base font-semibold tracking-widest text-primary uppercase sm:text-lg">
            Esgotado
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 px-1.5">
        <h3 className="line-clamp-2 text-sm leading-snug font-semibold transition-colors group-hover:text-primary">
          {product.name}
        </h3>
        <div className="mt-auto flex items-end justify-between gap-2">
          <Price
            priceCents={product.priceCents}
            regularPriceCents={product.regularPriceCents}
            tagClassName={cn("text-base", soldOut && "opacity-60")}
          />
          <span
            className="hidden size-8 shrink-0 -translate-x-1 items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 transition duration-300 group-hover:translate-x-0 group-hover:opacity-100 sm:flex"
            aria-hidden
          >
            <ArrowRight className="size-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ products, priorityCount = 0 }: { products: Product[]; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-7 lg:grid-cols-4">
      {products.map((product, i) => (
        <li key={product.id} className="flex">
          <ProductCard product={product} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul
      className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-7 lg:grid-cols-4"
      aria-busy="true"
      aria-label="Carregando produtos"
    >
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex flex-col gap-3 rounded-2xl p-2 ring-1 ring-border">
          <div className="aspect-square animate-pulse rounded-xl bg-muted" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
          <div className="h-6 w-1/3 animate-pulse rounded bg-muted" />
        </li>
      ))}
    </ul>
  );
}
