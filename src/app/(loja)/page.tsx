import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check, MessageCircle, PackageCheck, ShoppingBag, Store, Truck } from "lucide-react";
import { SearchForm } from "@/components/catalog/catalog-controls";
import { ProductGrid, ProductGridSkeleton } from "@/components/catalog/product-card";
import { CurlyArrow, DoodleHeart, SectionTitle, Sparkle } from "@/components/decor/doodles";
import { categoryIcon, tapeFor } from "@/components/home/category-icon";
import { HeroArt } from "@/components/home/hero-art";
import { socialHref } from "@/components/layout/social-links";
import { Button } from "@/components/ui/button";
import { catalogHref } from "@/lib/catalog/params";
import { getStoreInfo } from "@/lib/store-settings";
import { getCategories, getFeaturedProducts, getNewestProducts } from "@/lib/catalog/queries";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Ribbon />

      <div className="mx-auto flex max-w-6xl flex-col gap-20 px-4 pt-16 pb-20 sm:gap-24">
        <Suspense fallback={<CategoriesSkeleton />}>
          <Categories />
        </Suspense>

        {/* Fase 8: faixa de promoções (spec §3.1). */}

        <Suspense fallback={<ShelfSkeleton />}>
          <Shelf
            title="Destaques"
            eyebrow="Escolhidos a dedo"
            subtitle="Os queridinhos da loja"
            load={getFeaturedProducts}
            href={catalogHref({})}
            board
          />
        </Suspense>

        <HowItWorks />

        <Suspense fallback={<ShelfSkeleton />}>
          <Shelf
            title="Novidades"
            eyebrow="Fresquinhos"
            subtitle="Acabaram de chegar na papelaria"
            load={getNewestProducts}
            href={catalogHref({ sort: "novidades" })}
          />
        </Suspense>

        <SchoolListCta />
      </div>
    </>
  );
}

const PERKS = [
  { icon: Truck, label: "Entrega no seu bairro" },
  { icon: Store, label: "Retirada na loja" },
  { icon: MessageCircle, label: "Finalize pelo WhatsApp" },
];

function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Fundo quadriculado bem suave, apagando nas bordas. */}
      <div className="paper-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:py-20 lg:grid-cols-[1.05fr_1fr]">
        <div className="animate-rise">
          <p className="inline-flex -rotate-1 items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-sm font-medium text-primary shadow-sm">
            <Sparkle className="size-3.5" /> Papelaria online
          </p>
          <h1 className="mt-5 max-w-xl font-heading text-4xl leading-[1.08] font-semibold text-balance sm:text-5xl lg:text-6xl">
            Tudo para estudar, trabalhar e{" "}
            <span className="relative inline-block">
              <span className="highlight">criar</span>
              <Sparkle className="absolute -top-3 -right-5 size-5 text-tape-pink" />
            </span>
            .
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">
            Monte seu pedido em poucos cliques e finalize pelo WhatsApp. Entrega no seu bairro ou retirada na loja.
          </p>
          <SearchForm className="mt-8 max-w-lg" />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="lg" nativeButton={false} render={<Link href="/produtos" />}>
              Ver produtos <ArrowRight />
            </Button>
            <Button size="lg" variant="outline" nativeButton={false} render={<Link href="#como-funciona" />}>
              Como funciona
            </Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {PERKS.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-1.5">
                <Icon className="size-4 text-primary" aria-hidden /> {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="animate-rise [animation-delay:150ms]">
          <HeroArt />
        </div>
      </div>
    </section>
  );
}

const RIBBON = ["Cadernos", "Canetas e lápis", "Material escolar", "Escritório", "Presentes", "Lista de material escolar", "Washi tapes", "Agendas"];

/** Faixa de fita washi correndo (decorativa: o mesmo conteúdo está nos menus). */
function Ribbon() {
  const row = (copy: number) => (
    <ul className="flex shrink-0 items-center gap-6 pr-6" key={copy}>
      {RIBBON.map((item) => (
        <li key={item} className="flex items-center gap-6 whitespace-nowrap">
          {item}
          <Sparkle className="size-3.5 opacity-70" />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="overflow-x-clip py-3" aria-hidden>
      <div className="-mx-4 -rotate-1 overflow-hidden">
        <div className="washi h-auto! py-2.5 font-heading text-base font-medium text-note-foreground sm:text-lg [clip-path:none]!">
          <div className="animate-marquee flex w-max hover:[animation-play-state:paused]">{[0, 1].map(row)}</div>
        </div>
      </div>
    </div>
  );
}

/** Divisórias de fichário: uma cor de fita por categoria, aba numerada. */
const DIVIDERS = [
  { tab: "bg-tape-yellow", body: "bg-tape-yellow/55 dark:bg-tape-yellow/25" },
  { tab: "bg-tape-mint", body: "bg-tape-mint/55 dark:bg-tape-mint/25" },
  { tab: "bg-tape-sky", body: "bg-tape-sky/55 dark:bg-tape-sky/25" },
  { tab: "bg-tape-pink", body: "bg-tape-pink/55 dark:bg-tape-pink/25" },
];

async function Categories() {
  const categories = await getCategories();
  if (categories.length === 0) return null;
  return (
    <section className="flex flex-col gap-8" aria-labelledby="home-categorias">
      <SectionTitle id="home-categorias" eyebrow="Por onde começar?" title="Categorias" subtitle="Encontre rapidinho o que você precisa" />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
        {categories.map((c, i) => {
          const Icon = categoryIcon(c.slug);
          const color = DIVIDERS[i % DIVIDERS.length];
          return (
            <li key={c.id}>
              <Link
                href={catalogHref({ category: c.slug })}
                className="group relative flex h-full flex-col pt-6 outline-none transition duration-300 hover:-translate-y-1.5 focus-visible:ring-3 focus-visible:ring-ring/50 rounded-2xl"
              >
                <span
                  className={cn(
                    "absolute top-0 flex h-6 w-16 items-center justify-center rounded-t-xl font-heading text-xs font-semibold text-note-foreground",
                    color.tab,
                  )}
                  style={{ left: `${10 + (i % 3) * 18}%` }}
                  aria-hidden
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span
                  className={cn(
                    "flex flex-1 flex-col gap-3 rounded-2xl p-5 transition-shadow duration-300 group-hover:shadow-[0_16px_28px_-18px_oklch(0_0_0/45%)]",
                    color.body,
                  )}
                >
                  <span className="flex size-12 items-center justify-center rounded-full bg-card text-primary shadow-sm transition-transform duration-300 group-hover:-rotate-12">
                    <Icon className="size-6" aria-hidden />
                  </span>
                  <span className="font-heading text-lg leading-tight font-semibold">{c.name}</span>
                  {c.description && <span className="line-clamp-2 text-sm text-foreground/70">{c.description}</span>}
                  <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-foreground/70 transition-colors group-hover:text-primary">
                    Ver itens <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </span>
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
  eyebrow,
  subtitle,
  load,
  href,
  board,
}: {
  title: string;
  eyebrow?: string;
  subtitle: string;
  load: () => Promise<Awaited<ReturnType<typeof getNewestProducts>>>;
  href: string;
  /** Exibe a vitrine num "mural" quadriculado preso com fitas. */
  board?: boolean;
}) {
  const products = await load();
  if (products.length === 0) return null;
  const id = `home-${title.toLowerCase()}`;
  return (
    <section
      className={cn("relative flex flex-col gap-8", board && "paper-grid rounded-3xl border px-4 py-8 sm:px-8 sm:py-10")}
      aria-labelledby={id}
    >
      {board && (
        <>
          <span className="washi absolute -top-3 left-8 w-28 -rotate-3" aria-hidden />
          <span className="washi washi-pink absolute -top-2.5 right-10 w-24 rotate-2" aria-hidden />
          <DoodleHeart className="absolute top-8 right-8 hidden size-7 rotate-12 text-tape-pink sm:block" />
        </>
      )}
      <div className="flex items-end justify-between gap-4">
        <SectionTitle id={id} eyebrow={eyebrow} title={title} subtitle={subtitle} />
        <Button variant="link" nativeButton={false} render={<Link href={href} />} className="shrink-0">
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
      <SectionTitle id="home-como-funciona" eyebrow="Sem complicação" title="Como funciona" subtitle="Simples como riscar um item da lista" />
      <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li
            key={title}
            className="sticky-note lift relative rounded-sm p-5 pt-7"
            style={{ rotate: `${[-1.5, 1, -1, 1.5][i]}deg` }}
          >
            <span className={`washi ${tapeFor(i + 1)} absolute -top-2.5 left-6 h-5 w-14 rotate-[-4deg]`} aria-hidden />
            <span className="flex items-center gap-2 font-heading text-lg font-semibold">
              <span className="flex size-8 items-center justify-center rounded-full bg-note-foreground text-sm text-note">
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

const LIST_NOTE = ["Caderno 10 matérias", "Lápis e borracha", "Cola e tesoura", "Estojo"];

async function SchoolListCta() {
  const whatsapp = socialHref(await getStoreInfo(), "whatsapp", "Olá! Quero enviar a minha lista de material escolar.");
  return (
    <section className="paper-lines relative overflow-hidden rounded-3xl border px-6 py-12 pl-16 sm:px-12 sm:pl-20">
      <span className="washi washi-pink absolute -top-1 right-10 h-6 w-28 rotate-3" aria-hidden />
      <Sparkle className="absolute top-8 right-[42%] hidden size-6 text-tape-yellow lg:block" />
      <div className="grid items-center gap-10 lg:grid-cols-[1fr_auto]">
        <div className="relative">
          <h2 className="max-w-xl font-heading text-2xl font-semibold sm:text-4xl">Tem a lista de material escolar?</h2>
          <p className="mt-3 max-w-xl text-muted-foreground sm:text-lg">
            Mande uma foto da lista pelo WhatsApp e a gente separa tudo para você — é só buscar ou receber em casa.
          </p>
          <div className="relative mt-7 inline-block">
            <Button
              size="lg"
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
            <CurlyArrow className="absolute top-1/2 -right-24 hidden h-12 w-20 -translate-y-1/2 -scale-x-100 rotate-[200deg] text-primary/60 sm:block" />
          </div>
        </div>
        <div className="sticky-note hidden w-56 rotate-3 rounded-sm p-5 pt-6 lg:block" aria-hidden>
          <span className="washi washi-mint absolute -top-2.5 left-1/2 h-5 w-16 -translate-x-1/2 -rotate-2" />
          <p className="font-heading text-lg font-semibold">Lista do 6º ano</p>
          <ul className="mt-2 space-y-1.5 font-heading">
            {LIST_NOTE.map((item, i) => (
              <li key={item} className="flex items-center gap-2">
                <span className="flex size-4 items-center justify-center rounded-sm border-2 border-note-foreground/60">
                  {i < 2 && <Check className="size-3" strokeWidth={3.5} />}
                </span>
                <span className={i < 2 ? "line-through decoration-2 opacity-70" : ""}>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function CategoriesSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-44 animate-pulse rounded-2xl bg-muted" />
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
