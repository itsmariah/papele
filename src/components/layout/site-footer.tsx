import Link from "next/link";
import { Suspense } from "react";
import { MapPin, PenLine } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getStoreAddress } from "@/lib/store-settings";
import { SocialLinks } from "./social-links";

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-muted/50">
      <div className="perforated h-1.5" aria-hidden />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <p className="inline-flex items-center gap-1.5 font-heading text-2xl font-semibold text-primary">
            <PenLine className="size-5" aria-hidden /> {siteConfig.name}
          </p>
          <p className="mt-2 max-w-sm text-muted-foreground">{siteConfig.description}</p>
          <SocialLinks className="mt-4" withLabels />
        </div>

        <nav aria-label="Rodapé">
          <p className="font-semibold">Loja</p>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            <li><FooterLink href="/produtos">Produtos</FooterLink></li>
            <li><FooterLink href="/carrinho">Carrinho</FooterLink></li>
            <li><FooterLink href="/conta">Minha conta</FooterLink></li>
            <li><FooterLink href="/conta/pedidos">Meus pedidos</FooterLink></li>
          </ul>
        </nav>

        <div>
          <p className="font-semibold">Horário de atendimento</p>
          <ul className="mt-2 space-y-1 text-muted-foreground">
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
      <p className="border-t px-4 py-5 text-center text-xs text-muted-foreground">
        © {siteConfig.name} · Pedidos finalizados pelo WhatsApp
      </p>
    </footer>
  );
}

async function StoreAddress() {
  const address = await getStoreAddress();
  if (!address) return null;
  return (
    <>
      <p className="mt-4 font-semibold">Endereço</p>
      <address className="mt-2 flex gap-1.5 whitespace-pre-line text-muted-foreground not-italic">
        <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
        {address}
      </address>
    </>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-8 items-center rounded hover:text-primary">
      {children}
    </Link>
  );
}
