import Link from "next/link";
import { Suspense } from "react";
import { Heart, Menu, PenLine, ShoppingCart, User } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { siteConfig } from "@/config/site";
import { cartItemCount } from "@/lib/cart/cookie";
import { catalogHref } from "@/lib/catalog/params";
import { getCategories } from "@/lib/catalog/queries";
import { MobileMenu } from "./mobile-menu";
import { StaffPanelLink } from "./staff-panel-link";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-1">
          <Suspense fallback={<MenuButtonPlaceholder />}>
            <MobileMenuWithCategories />
          </Suspense>
          <Logo />
        </div>

        <nav aria-label="Principal" className="hidden items-center gap-1 text-sm font-medium md:flex">
          <NavLink href="/produtos">Produtos</NavLink>
          <Suspense fallback={null}>
            <TopCategories />
          </Suspense>
        </nav>

        <div className="flex items-center gap-0.5">
          <Suspense fallback={null}>
            <StaffPanelLink />
          </Suspense>
          <ThemeToggle />
          <IconLink href="/conta/favoritos" label="Favoritos" className="hidden sm:inline-flex">
            <Heart className="size-5" aria-hidden />
          </IconLink>
          <IconLink href="/conta" label="Minha conta">
            <User className="size-5" aria-hidden />
          </IconLink>
          <Suspense fallback={<CartLink count={0} />}>
            <CartBadge />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

function Logo() {
  return (
    <Link href="/" className="group inline-flex items-center gap-1.5 rounded-md font-heading text-2xl font-semibold text-primary">
      <PenLine className="size-5 transition-transform duration-300 group-hover:-rotate-12" aria-hidden />
      {siteConfig.name}
    </Link>
  );
}

/** Categorias vêm do cache do catálogo (não dependem da requisição). */
async function MobileMenuWithCategories() {
  const categories = await getCategories();
  return <MobileMenu categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} />;
}

async function TopCategories() {
  const categories = (await getCategories()).slice(0, 4);
  return categories.map((c) => (
    <NavLink key={c.slug} href={catalogHref({ category: c.slug })}>
      {c.name}
    </NavLink>
  ));
}

function MenuButtonPlaceholder() {
  return (
    <span className="inline-flex size-10 items-center justify-center md:hidden" aria-hidden>
      <Menu className="size-5" />
    </span>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="rounded-full px-3 py-2 transition-colors hover:bg-accent hover:text-accent-foreground">
      {children}
    </Link>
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
        <ShoppingCart className="size-5" aria-hidden />
        {count > 0 && (
          <span className="absolute -top-2 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground animate-in zoom-in">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
    </IconLink>
  );
}

function IconLink({
  href,
  label,
  className,
  children,
}: {
  href: string;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={`inline-flex size-10 items-center justify-center rounded-full hover:bg-accent hover:text-accent-foreground ${className ?? ""}`}
    >
      {children}
    </Link>
  );
}
