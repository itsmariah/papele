import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { getCurrentStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { getCatalogOptions } from "../_components/catalog-options";
import { ProductForm } from "../_components/product-form";

export const metadata: Metadata = { title: "Novo produto" };

export default async function NewProductPage() {
  await requirePermission("catalog.manage");
  const [store, supabase] = await Promise.all([getCurrentStore(), createClient()]);
  const { categories, subcategories } = await getCatalogOptions(supabase, store.id);

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <Link href="/admin/produtos" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" /> Produtos
      </Link>
      <h1 className="font-heading text-2xl font-semibold">Novo produto</h1>
      <ProductForm
        categories={categories}
        subcategories={subcategories}
        defaultValues={{
          name: "",
          slug: "",
          sku: "",
          description: "",
          categoryId: "",
          subcategoryIds: [],
          price: "",
          status: "draft",
          featured: false,
          lowStockThreshold: 5,
          initialStock: 0,
          salePrice: "",
          saleStart: "",
          saleEnd: "",
        }}
      />
    </div>
  );
}
