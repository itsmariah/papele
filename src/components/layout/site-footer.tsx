import { siteConfig } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-muted/40">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-2">
        <div>
          <p className="font-heading text-xl font-semibold text-primary">{siteConfig.name}</p>
          <p className="mt-1 text-muted-foreground">{siteConfig.description}</p>
        </div>
        <div>
          <p className="font-semibold">Horário de atendimento</p>
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {siteConfig.businessHours.map((d) => (
              <li key={d.label}>
                {d.label}: {d.hours}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="pb-6 text-center text-xs text-muted-foreground">
        © {siteConfig.name}
      </p>
    </footer>
  );
}
