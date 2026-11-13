"use client";

import { useState } from "react";
import Image from "next/image";
import { ProductPhoto } from "@/components/catalog/product-card";
import type { ProductImage } from "@/lib/catalog/queries";
import { cn } from "@/lib/utils";

export function ProductGallery({ images, dimmed }: { images: ProductImage[]; dimmed?: boolean }) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? null;

  return (
    <div className="flex flex-col gap-4">
      {/* Polaroid presa com fitas. */}
      <div className="relative -rotate-1 rounded-md bg-card p-3 pb-12 shadow-[0_24px_40px_-24px_oklch(0_0_0/50%)] ring-1 ring-border sm:p-4 sm:pb-14">
        <span className="washi absolute -top-3 -left-4 z-10 w-24 -rotate-[30deg]" aria-hidden />
        <span className="washi washi-mint absolute -top-3 -right-4 z-10 w-24 rotate-[30deg]" aria-hidden />
        <ProductPhoto image={current} sizes="(min-width: 768px) 50vw, 100vw" priority dimmed={dimmed} className="rounded-sm" />
      </div>
      {images.length > 1 && (
        <ul className="grid grid-cols-5 gap-2" aria-label="Fotos do produto">
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Ver foto ${i + 1} de ${images.length}`}
                aria-current={i === active}
                className={cn(
                  "relative block aspect-square w-full overflow-hidden rounded-lg bg-muted ring-2 ring-transparent outline-none transition focus-visible:ring-ring/50",
                  i === active ? "ring-primary" : "opacity-70 hover:opacity-100",
                )}
              >
                <Image src={img.url} alt="" fill sizes="96px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
