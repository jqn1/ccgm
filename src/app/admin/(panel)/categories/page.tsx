import type { Metadata } from "next";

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
        <h1 className="text-xl font-semibold tracking-tight">Categorías</h1>
        <p className="text-sm text-muted-foreground">
          Lista cerrada acordada con el centro cultural. Los ejemplares usan
          estas categorías en los filtros del catálogo.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lista actual</CardTitle>
          <CardDescription>
            No puedes eliminar una categoría que esté en uso.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CategoryManager categories={categories} />
        </CardContent>
      </Card>
    </div>
  );
}
