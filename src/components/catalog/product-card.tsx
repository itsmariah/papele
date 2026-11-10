import Image from "next/image";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import { formatCents } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Availability, ProductCard as Product, ProductImage } from "@/lib/catalog/queries";

const AVAILABILITY: Record<Availability, { label: string; className: string }> = {
  in_stock: { label: "Disponível", className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  low_stock: { label: "Últimas unidades", className: "bg-amber-50 text-amber-800 ring-amber-600/20" },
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
}: {
  image: ProductImage | null;
  sizes: string;
  priority?: boolean;
  dimmed?: boolean;
}) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
      {image ? (
        <Image
          src={image.url}
          alt={image.alt}
          fill
          sizes={sizes}
          preload={priority}
          className={cn("object-cover transition-transform duration-300 group-hover:scale-105", dimmed && "opacity-60 grayscale")}
        />
      ) : (
        <div className="flex size-full items-center justify-center text-muted-foreground">
          <ImageOff className="size-8" aria-hidden />
          <span className="sr-only">Produto sem foto</span>
        </div>
      )}
    </div>
  );
}

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const soldOut = product.availability === "out_of_stock";
  return (
    <Link href={`/produtos/${product.slug}`} className="group flex flex-col gap-3 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <ProductPhoto
        image={product.image}
        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
        priority={priority}
        dimmed={soldOut}
      />
      <div className="flex flex-1 flex-col gap-1 px-0.5">
        <h3 className="line-clamp-2 text-sm font-medium group-hover:text-primary">{product.name}</h3>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
          <span className={cn("font-semibold", soldOut && "text-muted-foreground")}>{formatCents(product.priceCents)}</span>
          {product.availability !== "in_stock" && <AvailabilityBadge availability={product.availability} />}
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ products, priorityCount = 0 }: { products: Product[]; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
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
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Carregando produtos">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex flex-col gap-3">
          <div className="aspect-square animate-pulse rounded-xl bg-muted" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
          <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
        </li>
      ))}
    </ul>
  );
}
