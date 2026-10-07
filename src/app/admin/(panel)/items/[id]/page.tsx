import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ItemForm } from "@/components/admin/item-form";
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
        <Link
          href="/admin/items"
          className="mb-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden /> Volver al listado
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">Editar ejemplar</h1>
        <p className="text-sm text-muted-foreground">
          {item.locationCode} · {item.title}
        </p>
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
