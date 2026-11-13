import Link from "next/link";
import { Suspense } from "react";
import { Clock, MapPin, PenLine } from "lucide-react";
import { DoodleHeart, Sparkle, TornEdge } from "@/components/decor/doodles";
import { siteConfig } from "@/config/site";
import { getStoreAddress } from "@/lib/store-settings";
import { SocialLinks } from "./social-links";

export function SiteFooter() {
  return (
    <footer className="mt-auto">
      <TornEdge className="fill-secondary" />
      <div className="bg-secondary">
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 pt-10 pb-12 text-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.1fr]">
          <Sparkle className="absolute top-8 left-[44%] hidden size-6 text-tape-yellow lg:block" />

          <div>
            <p className="inline-flex items-center gap-2 font-heading text-2xl font-semibold text-primary">
              <span className="sticker flex size-9 -rotate-6 items-center justify-center bg-primary! text-primary-foreground!">
                <PenLine className="size-4.5" aria-hidden />
              </span>
              {siteConfig.name}
            </p>
            <p className="mt-3 max-w-sm text-muted-foreground">{siteConfig.description}</p>
            <SocialLinks className="mt-5" withLabels />
          </div>

          <nav aria-label="Rodapé">
            <p className="font-heading text-base font-semibold">Loja</p>
            <ul className="mt-2 space-y-0.5 text-muted-foreground">
              <li><FooterLink href="/produtos">Produtos</FooterLink></li>
              <li><FooterLink href="/carrinho">Carrinho</FooterLink></li>
              <li><FooterLink href="/conta">Minha conta</FooterLink></li>
              <li><FooterLink href="/conta/pedidos">Meus pedidos</FooterLink></li>
              <li><FooterLink href="/conta/favoritos">Favoritos</FooterLink></li>
            </ul>
          </nav>

          {/* Post-it com horário e endereço. */}
          <div className="sticky-note relative max-w-xs rotate-1 rounded-sm p-5 pt-6 sm:col-span-2 lg:col-span-1">
            <span className="washi washi-sky absolute -top-2.5 left-1/2 h-5 w-20 -translate-x-1/2 -rotate-2" aria-hidden />
            <p className="flex items-center gap-1.5 font-heading text-base font-semibold">
              <Clock className="size-4" aria-hidden /> Horário de atendimento
            </p>
            <ul className="mt-2 space-y-0.5 opacity-90">
              {siteConfig.businessHours.map((d) => (
                <li key={d.label}>
                  {d.label}: {d.hours}
                </li>
              ))}
            </ul>
            <Suspense fallback={null}>
              <StoreAddress />
            </Suspense>
          </div>
        </div>
        <p className="flex items-center justify-center gap-1.5 border-t border-dashed border-foreground/15 px-4 py-5 text-center text-xs text-muted-foreground">
          © {siteConfig.name} · Pedidos finalizados pelo WhatsApp · Feito com
          <DoodleHeart className="size-3.5 text-primary" />
          <span className="sr-only">carinho</span>
        </p>
      </div>
    </footer>
  );
}

async function StoreAddress() {
  const address = await getStoreAddress();
  if (!address) return null;
  return (
    <>
      <p className="mt-4 flex items-center gap-1.5 font-heading text-base font-semibold">
        <MapPin className="size-4" aria-hidden /> Endereço
      </p>
      <address className="mt-1 whitespace-pre-line not-italic opacity-90">{address}</address>
    </>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-8 items-center rounded transition-colors hover:text-primary">
      {children}
    </Link>
  );
}
