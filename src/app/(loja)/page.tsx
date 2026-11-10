import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, MessageCircle, PackageCheck, ShoppingBag, Truck } from "lucide-react";
import { SearchForm } from "@/components/catalog/catalog-controls";
import { ProductGrid, ProductGridSkeleton } from "@/components/catalog/product-card";
import { categoryIcon, tapeFor } from "@/components/home/category-icon";
import { HeroArt } from "@/components/home/hero-art";
import { socialHref } from "@/components/layout/social-links";
import { Button } from "@/components/ui/button";
import { catalogHref } from "@/lib/catalog/params";
import { getCategories, getFeaturedProducts, getNewestProducts } from "@/lib/catalog/queries";

export default function HomePage() {
  return (
    <>
      <Hero />

      <div className="mx-auto flex max-w-6xl flex-col gap-20 px-4 pb-20">
        <Suspense fallback={<CategoriesSkeleton />}>
          <Categories />
        </Suspense>

        {/* Fase 8: faixa de promoções (spec §3.1). */}

        <Suspense fallback={<ShelfSkeleton />}>
          <Shelf title="Destaques" subtitle="Os queridinhos da loja" load={getFeaturedProducts} href={catalogHref({})} />
        </Suspense>

        <HowItWorks />

        <Suspense fallback={<ShelfSkeleton />}>
          <Shelf
            title="Novidades"
            subtitle="Acabaram de chegar"
            load={getNewestProducts}
            href={catalogHref({ sort: "novidades" })}
          />
        </Suspense>

        <SchoolListCta />
      </div>
    </>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Fundo quadriculado bem suave, apagando nas bordas. */}
      <div className="paper-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:py-20 lg:grid-cols-[1.05fr_1fr]">
        <div className="animate-rise">
          <p className="inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-sm font-medium text-primary">
            <span className="size-2 rounded-full bg-primary" aria-hidden /> Papelaria online
          </p>
          <h1 className="mt-4 max-w-xl font-heading text-4xl leading-tight font-semibold text-balance sm:text-5xl lg:text-6xl">
            Tudo para estudar, trabalhar e <span className="highlight">criar</span>.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">
            Monte seu pedido em poucos cliques e finalize pelo WhatsApp. Entrega no seu bairro ou retirada na loja.
          </p>
          <SearchForm className="mt-8 max-w-lg" />
          <div className="mt-4 flex flex-wrap gap-3">
            <Button size="lg" nativeButton={false} render={<Link href="/produtos" />}>
              Ver produtos <ArrowRight />
            </Button>
            <Button size="lg" variant="outline" nativeButton={false} render={<Link href="#como-funciona" />}>
              Como funciona
            </Button>
          </div>
        </div>
        <div className="animate-rise [animation-delay:150ms]">
          <HeroArt />
        </div>
      </div>
    </section>
  );
}

async function Categories() {
  const categories = await getCategories();
  if (categories.length === 0) return null;
  return (
    <section className="flex flex-col gap-6" aria-labelledby="home-categorias">
      <SectionTitle id="home-categorias" title="Categorias" subtitle="Encontre rapidinho o que você precisa" />
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {categories.map((c, i) => {
          const Icon = categoryIcon(c.slug);
          return (
            <li key={c.id}>
              <Link
                href={catalogHref({ category: c.slug })}
                className="lift relative flex h-full flex-col gap-3 rounded-xl border bg-card p-5 pt-6 hover:border-primary"
              >
                <span className={`washi ${tapeFor(i)} absolute -top-2.5 left-1/2 h-5 w-16 -translate-x-1/2 -rotate-2`} aria-hidden />
                <span className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="font-heading text-lg font-semibold">{c.name}</span>
                {c.description && <span className="line-clamp-2 text-sm text-muted-foreground">{c.description}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

async function Shelf({
  title,
  subtitle,
  load,
  href,
}: {
  title: string;
  subtitle: string;
  load: () => Promise<Awaited<ReturnType<typeof getNewestProducts>>>;
  href: string;
}) {
  const products = await load();
  if (products.length === 0) return null;
  const id = `home-${title.toLowerCase()}`;
  return (
    <section className="flex flex-col gap-6" aria-labelledby={id}>
      <div className="flex items-end justify-between gap-4">
        <SectionTitle id={id} title={title} subtitle={subtitle} />
        <Button variant="link" nativeButton={false} render={<Link href={href} />}>
          Ver todos <ArrowRight />
        </Button>
      </div>
      <ProductGrid products={products} />
    </section>
  );
}

const STEPS = [
  { icon: ShoppingBag, title: "Escolha", text: "Navegue pelas categorias ou busque pelo nome e coloque no carrinho." },
  { icon: Truck, title: "Faça o pedido", text: "Escolha entrega no seu bairro ou retirada. O frete aparece na hora." },
  { icon: MessageCircle, title: "Finalize no WhatsApp", text: "Enviamos o resumo pronto: é só mandar e combinar o pagamento." },
  { icon: PackageCheck, title: "Receba ou retire", text: "Separamos seus itens assim que o pedido chega e avisamos você." },
];

function HowItWorks() {
  return (
    <section id="como-funciona" className="scroll-mt-24" aria-labelledby="home-como-funciona">
      <SectionTitle id="home-como-funciona" title="Como funciona" subtitle="Simples como riscar um item da lista" />
      <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li
            key={title}
            className="sticky-note lift relative rounded-sm p-5 pt-7"
            style={{ rotate: `${[-1.5, 1, -1, 1.5][i]}deg` }}
          >
            <span className={`washi ${tapeFor(i + 1)} absolute -top-2.5 left-6 h-5 w-14 rotate-[-4deg]`} aria-hidden />
            <span className="flex items-center gap-2 font-heading text-lg font-semibold">
              <span className="flex size-8 items-center justify-center rounded-full bg-note-foreground text-note text-sm">
                {i + 1}
              </span>
              {title}
            </span>
            <Icon className="absolute top-5 right-5 size-6 opacity-50" aria-hidden />
            <p className="mt-2 text-sm leading-relaxed opacity-90">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function SchoolListCta() {
  const whatsapp = socialHref("whatsapp");
  return (
    <section className="paper-lines relative overflow-hidden rounded-2xl border px-6 py-10 pl-16 sm:px-12 sm:pl-20">
      <span className="washi washi-pink absolute -top-1 right-10 h-6 w-28 rotate-3" aria-hidden />
      <h2 className="max-w-xl font-heading text-2xl font-semibold sm:text-3xl">Tem a lista de material escolar?</h2>
      <p className="mt-2 max-w-xl text-muted-foreground">
        Mande uma foto da lista pelo WhatsApp e a gente separa tudo para você — é só buscar ou receber em casa.
      </p>
      <Button
        size="lg"
        className="mt-6"
        nativeButton={false}
        render={
          <a
            href={whatsapp ?? "#"}
            aria-disabled={whatsapp ? undefined : true}
            target={whatsapp ? "_blank" : undefined}
            rel={whatsapp ? "noopener noreferrer" : undefined}
          />
        }
      >
        <MessageCircle /> Enviar lista pelo WhatsApp
      </Button>
    </section>
  );
}

function SectionTitle({ id, title, subtitle }: { id: string; title: string; subtitle?: string }) {
  return (
    <div>
      <h2 id={id} className="font-heading text-3xl font-semibold">
        {title}
      </h2>
      {subtitle && <p className="mt-1 text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

function CategoriesSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-32 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}

function ShelfSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <ProductGridSkeleton count={4} />
    </div>
  );
}
