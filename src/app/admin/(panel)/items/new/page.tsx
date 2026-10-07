import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ItemForm } from "@/components/admin/item-form";
import { listCategories } from "@/lib/items";

export const metadata: Metadata = {
  title: "Nuevo ejemplar",
};

export default async function NewItemPage() {
  const categories = await listCategories();

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <Link
          href="/admin/items"
          className="mb-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden /> Volver al listado
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">Nuevo ejemplar</h1>
        <p className="text-sm text-muted-foreground">
          Escanea el ISBN para autocompletar y revisa los datos antes de guardar.
        </p>
      </div>

      <ItemForm categories={categories} />
    </div>
  );
}
