import { Mail } from "lucide-react";
import { siteConfig, type SocialNetwork } from "@/config/site";
import { cn } from "@/lib/utils";

/** Lucide 1.x não traz ícones de marca: estes seguem o mesmo traço (24px, stroke 2). */
function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="0.6" fill="currentColor" />
    </svg>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3.5 20.5l1.3-4.1A8.5 8.5 0 1 1 8 19.4z" />
      <path d="M9 8.6c0 3.4 3 6.4 6.4 6.4l1-1.3-1.9-1-1 .8a4.5 4.5 0 0 1-2.9-2.9l.8-1-1-1.9z" />
    </svg>
  );
}

const NETWORKS: Record<SocialNetwork, { label: string; Icon: React.ComponentType<{ className?: string }> }> = {
  instagram: { label: "Instagram", Icon: InstagramIcon },
  whatsapp: { label: "WhatsApp", Icon: WhatsAppIcon },
  email: { label: "E-mail", Icon: Mail },
};

export function socialHref(network: SocialNetwork): string | null {
  const value = siteConfig.social[network] as string;
  if (!value) return null;
  return network === "email" && !value.startsWith("mailto:") ? `mailto:${value}` : value;
}

export function SocialLinks({ className, withLabels }: { className?: string; withLabels?: boolean }) {
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {(Object.keys(NETWORKS) as SocialNetwork[]).map((network) => {
        const { label, Icon } = NETWORKS[network];
        const href = socialHref(network);
        const external = href?.startsWith("http");
        return (
          <li key={network}>
            <a
              href={href ?? "#"}
              aria-disabled={href ? undefined : true}
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
              aria-label={withLabels ? undefined : `${label}${href ? "" : " (em breve)"}`}
              className={cn(
                "inline-flex min-h-10 items-center gap-2 rounded-full border bg-background px-3 text-sm font-medium transition-colors hover:border-primary hover:text-primary",
                !withLabels && "size-10 justify-center px-0",
                !href && "opacity-70",
              )}
            >
              <Icon className="size-[18px]" />
              {withLabels && <span>{label}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
