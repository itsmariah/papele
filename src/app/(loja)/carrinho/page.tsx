import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ShoppingCart, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/catalog/empty-state";
import { ProductPhoto } from "@/components/catalog/product-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getCartDetails, type CartItem } from "@/lib/cart/details";
import { MAX_LINE_QUANTITY } from "@/lib/cart/cookie";
import { formatCents } from "@/lib/format";
import { CartItemControls, FixCartButton } from "./cart-item-controls";

export const metadata: Metadata = { title: "Carrinho" };

export default function CartPage() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="font-heading text-3xl font-semibold">Carrinho</h1>
      <Suspense fallback={<CartSkeleton />}>
        <CartContent />
      </Suspense>
    </section>
  );
}

async function CartContent() {
  const cart = await getCartDetails();

  if (cart.items.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState icon={ShoppingCart} title="Seu carrinho está vazio" description="Explore o catálogo e adicione o que precisar.">
          <Button nativeButton={false} render={<Link href="/produtos" />}>
            Ver produtos
          </Button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-4">
        {cart.hasIssues && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertTitle>Alguns itens mudaram</AlertTitle>
            <AlertDescription className="flex flex-col items-start gap-3">
              <p>Revise os itens destacados antes de finalizar: eles saíram de linha ou o estoque diminuiu.</p>
              <FixCartButton />
            </AlertDescription>
          </Alert>
        )}
        <ul className="divide-y rounded-xl border">
          {cart.items.map((item) => (
            <CartRow key={item.productId} item={item} />
          ))}
        </ul>
      </div>

      <aside className="flex h-fit flex-col gap-4 rounded-xl border p-5 lg:sticky lg:top-24">
        <h2 className="font-heading text-lg font-semibold">Resumo</h2>
        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">
              Subtotal ({cart.itemCount} {cart.itemCount === 1 ? "item" : "itens"})
            </dt>
            <dd className="font-semibold">{formatCents(cart.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Entrega</dt>
            <dd className="text-muted-foreground">calculada no checkout</dd>
          </div>
        </dl>
        {cart.hasIssues ? (
          <Button size="lg" disabled>
            Revise o carrinho para continuar
          </Button>
        ) : (
          <Button size="lg" nativeButton={false} render={<Link href="/checkout" />}>
            Finalizar pedido
          </Button>
        )}
        <p className="text-xs text-muted-foreground">
          Preços e estoque são conferidos de novo ao finalizar. O pedido é concluído pelo WhatsApp.
        </p>
      </aside>
    </div>
  );
}

const ISSUE_TEXT = {
  unavailable: () => "Não está mais à venda.",
  out_of_stock: () => "Esgotado no momento.",
  insufficient_stock: (n: number) => `Só temos ${n === 1 ? "1 unidade" : `${n} unidades`}.`,
} as const;

function CartRow({ item }: { item: CartItem }) {
  const max = Math.min(item.available ?? MAX_LINE_QUANTITY, MAX_LINE_QUANTITY);
  return (
    <li className="flex gap-4 p-4">
      <div className="w-20 shrink-0 sm:w-24">
        <ProductPhoto image={item.image} sizes="96px" dimmed={Boolean(item.issue)} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {item.slug ? (
            <Link href={`/produtos/${item.slug}`} className="font-medium hover:text-primary">
              {item.name}
            </Link>
          ) : (
            <span className="font-medium text-muted-foreground">{item.name}</span>
          )}
          {item.issue ? (
            <p className="text-sm font-medium text-destructive">{ISSUE_TEXT[item.issue](item.available ?? 0)}</p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {item.regularPriceCents !== null && (
                <>
                  <s>
                    <span className="sr-only">Preço normal: </span>
                    {formatCents(item.regularPriceCents)}
                  </s>{" "}
                  <span className="font-medium text-primary">
                    <span className="sr-only">na promoção: </span>
                    {formatCents(item.unitPriceCents)}
                  </span>
                </>
              )}
              {item.regularPriceCents === null && formatCents(item.unitPriceCents)} cada
            </p>
          )}
          <div className="mt-2">
            <CartItemControls
              productId={item.productId}
              quantity={item.quantity}
              max={max}
              name={item.name}
              canChange={item.issue !== "unavailable" && item.issue !== "out_of_stock"}
            />
          </div>
        </div>
        {!item.issue && <p className="font-semibold sm:text-right">{formatCents(item.lineTotalCents)}</p>}
      </div>
    </li>
  );
}

function CartSkeleton() {
  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]" aria-busy="true" aria-label="Carregando carrinho">
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
      <div className="h-48 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
