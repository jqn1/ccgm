import type { Metadata } from "next";

import { AdminBreadcrumbs } from "@/components/admin/admin-breadcrumbs";
import { CategoryManager } from "@/components/admin/category-manager";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listCategories } from "@/lib/items";

export const metadata: Metadata = {
  title: "Categorías",
};

export default async function CategoriesPage() {
  const categories = await listCategories();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <AdminBreadcrumbs items={[{ label: "Categorías" }]} />
        <h1 className="text-xl font-semibold tracking-tight">Categorías</h1>
        <p className="text-sm text-muted-foreground">
          Categorías del catálogo del centro cultural. Puedes agregar,
          renombrar, reordenar y eliminar; los cambios se ven de inmediato en
          los filtros del catálogo y en el formulario de ejemplares.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lista actual</CardTitle>
          <CardDescription>
            Usa las flechas para cambiar el orden en que aparecen en los filtros. No puedes eliminar una categoría que esté en uso.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CategoryManager categories={categories} />
        </CardContent>
      </Card>
    </div>
  );
}
