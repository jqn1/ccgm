import type { Metadata } from "next";

import { AdminBreadcrumbs } from "@/components/admin/admin-breadcrumbs";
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
        <AdminBreadcrumbs
          items={[
            { label: "Ejemplares", href: "/admin/items" },
            { label: "Nuevo ejemplar" },
          ]}
        />
        <h1 className="text-xl font-semibold tracking-tight">Nuevo ejemplar</h1>
        <p className="text-sm text-muted-foreground">
          Escanea el ISBN para autocompletar y revisa los datos antes de guardar.
        </p>
      </div>

      <ItemForm categories={categories} />
    </div>
  );
}
