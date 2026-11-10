import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { SearchForm } from "@/components/catalog/catalog-controls";
import { ProductGrid, ProductGridSkeleton } from "@/components/catalog/product-card";
import { Button } from "@/components/ui/button";
import { catalogHref } from "@/lib/catalog/params";
import { getCategories, getFeaturedProducts, getNewestProducts } from "@/lib/catalog/queries";

export default function HomePage() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">Papelaria</p>
        <h1 className="mt-2 max-w-2xl font-heading text-4xl font-semibold sm:text-5xl">
          Tudo para estudar, trabalhar e presentear.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          Monte seu pedido online e finalize pelo WhatsApp. Entrega no seu bairro ou retirada na loja.
        </p>
        <SearchForm className="mt-8 max-w-xl" />
      </section>

      <div className="mx-auto flex max-w-6xl flex-col gap-16 px-4 pb-20">
        <Suspense fallback={<CategoriesSkeleton />}>
          <Categories />
        </Suspense>

        {/* Fase 8: faixa de promoções (spec §3.1). */}

        <Suspense fallback={<ShelfSkeleton />}>
          <Shelf title="Destaques" load={getFeaturedProducts} href={catalogHref({})} />
        </Suspense>

        <Suspense fallback={<ShelfSkeleton />}>
          <Shelf title="Novidades" load={getNewestProducts} href={catalogHref({ sort: "novidades" })} />
        </Suspense>
      </div>
    </>
  );
}

async function Categories() {
  const categories = await getCategories();
  if (categories.length === 0) return null;
  return (
    <section className="flex flex-col gap-5" aria-labelledby="home-categorias">
      <h2 id="home-categorias" className="font-heading text-2xl font-semibold">
        Categorias
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {categories.map((c) => (
          <li key={c.id}>
            <Link
              href={catalogHref({ category: c.slug })}
              className="flex h-full flex-col justify-between gap-2 rounded-xl border bg-accent/40 p-4 font-medium transition-colors hover:border-primary hover:bg-accent hover:text-accent-foreground"
            >
              <span>{c.name}</span>
              {c.description && <span className="line-clamp-2 text-sm font-normal text-muted-foreground">{c.description}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Shelf({
  title,
  load,
  href,
}: {
  title: string;
  load: () => Promise<Awaited<ReturnType<typeof getNewestProducts>>>;
  href: string;
}) {
  const products = await load();
  if (products.length === 0) return null;
  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-heading text-2xl font-semibold">{title}</h2>
        <Button variant="link" nativeButton={false} render={<Link href={href} />}>
          Ver todos <ArrowRight />
        </Button>
      </div>
      <ProductGrid products={products} />
    </section>
  );
}

function CategoriesSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}

function ShelfSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="h-7 w-40 animate-pulse rounded bg-muted" />
      <ProductGridSkeleton count={4} />
    </div>
  );
}
