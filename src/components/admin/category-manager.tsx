"use client";

import { LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  createCategoryAction,
  deleteCategoryAction,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Category } from "@/lib/schema";

export function CategoryManager({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pending, startTransition] = useTransition();

  function add(event: React.FormEvent) {
    event.preventDefault();
    const value = name.trim();
    if (!value) return;
    startTransition(async () => {
      const res = await createCategoryAction(value);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setName("");
      toast.success("Categoría agregada");
      router.refresh();
    });
  }

  function remove(category: Category) {
    startTransition(async () => {
      const res = await deleteCategoryAction(category.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Categoría eliminada");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="flex gap-2">
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Nueva categoría (ej. Novela gráfica)"
          aria-label="Nombre de la nueva categoría"
        />
        <Button type="submit" disabled={pending || !name.trim()}>
          {pending ? (
            <LoaderCircle className="animate-spin" aria-hidden />
          ) : (
            <Plus aria-hidden />
          )}
          Agregar
        </Button>
      </form>

      <ul className="divide-y rounded-lg border">
        {categories.map((category) => (
          <li
            key={category.id}
            className="flex items-center justify-between gap-3 px-4 py-2.5"
          >
            <span className="text-sm">{category.name}</span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => remove(category)}
              disabled={pending}
              aria-label={`Eliminar categoría ${category.name}`}
            >
              <Trash2 className="size-4 text-destructive" aria-hidden />
            </Button>
          </li>
        ))}
        {categories.length === 0 ? (
          <li className="px-4 py-6 text-center text-sm text-muted-foreground">
            No hay categorías todavía.
          </li>
        ) : null}
      </ul>
    </div>
  );
}
