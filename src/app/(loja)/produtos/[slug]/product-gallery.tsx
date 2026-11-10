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
    <div className="flex flex-col gap-3">
      <ProductPhoto image={current} sizes="(min-width: 768px) 50vw, 100vw" priority dimmed={dimmed} />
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
