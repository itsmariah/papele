import Link from "next/link";
import { PenLine } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { siteConfig } from "@/config/site";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center px-4 py-12">
      <div className="paper-grid absolute inset-0 -z-10 opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" aria-hidden />
      <ThemeToggle className="absolute top-4 right-4" />
      <Link href="/" className="mb-8 inline-flex items-center gap-2 font-heading text-3xl font-semibold text-primary">
        <PenLine className="size-6" aria-hidden /> {siteConfig.name}
      </Link>
      {children}
    </main>
  );
}
