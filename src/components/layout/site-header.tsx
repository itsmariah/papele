import Link from "next/link";
import { Suspense } from "react";
import { Heart, ShoppingCart, User } from "lucide-react";
import { siteConfig } from "@/config/site";
import { cartItemCount } from "@/lib/cart/cookie";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="font-heading text-2xl font-semibold text-primary">
          {siteConfig.name}
        </Link>

        <nav className="hidden gap-6 text-sm font-medium sm:flex">
          <Link href="/produtos" className="hover:text-primary">
            Produtos
          </Link>
        </nav>

        <div className="flex items-center gap-1">
          <IconLink href="/conta/favoritos" label="Favoritos">
            <Heart className="size-5" />
          </IconLink>
          <IconLink href="/conta" label="Minha conta">
            <User className="size-5" />
          </IconLink>
          <Suspense fallback={<CartLink count={0} />}>
            <CartBadge />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

/** Lê o cookie do carrinho, por isso fica num Suspense próprio. */
async function CartBadge() {
  return <CartLink count={await cartItemCount()} />;
}

function CartLink({ count }: { count: number }) {
  const label = count > 0 ? `Carrinho, ${count} ${count === 1 ? "item" : "itens"}` : "Carrinho";
  return (
    <IconLink href="/carrinho" label={label}>
      <span className="relative">
        <ShoppingCart className="size-5" />
        {count > 0 && (
          <span className="absolute -top-2 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
    </IconLink>
  );
}

function IconLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="inline-flex size-10 items-center justify-center rounded-full hover:bg-accent hover:text-accent-foreground"
    >
      {children}
    </Link>
  );
}
