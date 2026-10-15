import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminBreadcrumbs } from "@/components/admin/admin-breadcrumbs";
import { DeleteItemButton } from "@/components/admin/delete-item-button";
import { ItemForm } from "@/components/admin/item-form";
import { Button } from "@/components/ui/button";
import { getItemById, listCategories } from "@/lib/items";

export const metadata: Metadata = {
  title: "Editar ejemplar",
};

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditItemPage({ params }: Props) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) notFound();

  const [item, categories] = await Promise.all([
    getItemById(numericId),
    listCategories(),
  ]);
  if (!item) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <AdminBreadcrumbs
          items={[
            { label: "Ejemplares", href: "/admin/items" },
            { label: item.locationCode },
          ]}
        />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight">Editar ejemplar</h1>
            <p className="text-sm text-muted-foreground">
              {item.locationCode} · {item.title}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link href={`/libro/${item.locationCode}`} target="_blank">
                <ExternalLink aria-hidden /> Ver en catálogo
              </Link>
            </Button>
            <DeleteItemButton
              id={item.id}
              title={item.title}
              redirectTo="/admin/items"
              withLabel
            />
          </div>
        </div>
      </div>

      <ItemForm
        categories={categories}
        initial={{
          id: item.id,
          title: item.title,
          authors: item.authors,
          type: item.type,
          categoryId: String(item.categoryId),
          year: item.year ? String(item.year) : "",
          isbn: item.isbn ?? "",
          description: item.description ?? "",
          coverPath: item.coverPath ?? "",
          available: item.available,
          locationCode: item.locationCode,
        }}
      />
    </div>
  );
}
