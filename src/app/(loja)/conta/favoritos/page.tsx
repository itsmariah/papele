import type { Metadata } from "next";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { currentPrice, PRICE_COLUMNS } from "@/lib/catalog/pricing";
import { formatCents } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { RemoveFavoriteButton } from "./remove-favorite-button";

export const metadata: Metadata = { title: "Favoritos" };

export default async function FavoritesPage() {
  const user = await requireUser("/conta/favoritos");
  const supabase = await createClient();
  // O RLS de products esconde itens que deixaram de estar publicados.
  const { data: favorites } = await supabase
    .from("favorites")
    .select(`product_id, products(name, slug, ${PRICE_COLUMNS})` as const)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const items = (favorites ?? []).filter((f) => f.products);

  return (
    <div className="space-y-4">
      <h2 className="font-heading text-xl font-semibold">Favoritos</h2>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
          <Heart className="size-8 text-primary" />
          <p className="text-muted-foreground">Você ainda não favoritou nenhum produto.</p>
          <Button variant="outline" nativeButton={false} render={<Link href="/produtos" />}>
            Ver produtos
          </Button>
        </div>
      ) : (
        <ul className="divide-y rounded-xl border">
          {items.map(({ product_id, products: p }) => (
            <li key={product_id} className="flex items-center justify-between gap-4 px-4 py-3">
              <Link href={`/produtos/${p!.slug}`} className="min-w-0 font-medium hover:text-primary">
                <span className="block truncate">{p!.name}</span>
                <FavoritePrice product={p!} />
              </Link>
              <RemoveFavoriteButton productId={product_id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FavoritePrice({ product }: { product: Parameters<typeof currentPrice>[0] }) {
  const { priceCents, regularPriceCents } = currentPrice(product);
  return (
    <span className="text-sm text-muted-foreground">
      {regularPriceCents !== null && (
        <>
          <s>
            <span className="sr-only">Preço normal: </span>
            {formatCents(regularPriceCents)}
          </s>{" "}
          <span className="sr-only">na promoção: </span>
        </>
      )}
      <span className={regularPriceCents !== null ? "font-medium text-primary" : undefined}>{formatCents(priceCents)}</span>
    </span>
  );
}
