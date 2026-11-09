import Link from "next/link";
import { siteConfig } from "@/config/site";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8 font-heading text-3xl font-semibold text-primary">
        {siteConfig.name}
      </Link>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
