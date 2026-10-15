"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  createCategoryAction,
  deleteCategoryAction,
  moveCategoryAction,
  renameCategoryAction,
} from "@/app/admin/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Category } from "@/lib/schema";

export function CategoryManager({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [pending, startTransition] = useTransition();

  function run(
    action: () => Promise<{ ok: boolean; error?: string }>,
    success?: string,
    after?: () => void,
  ) {
    startTransition(async () => {
      const res = await action();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      after?.();
      if (success) toast.success(success);
      router.refresh();
    });
  }

  function add(event: React.FormEvent) {
    event.preventDefault();
    const value = name.trim();
    if (!value) return;
    run(() => createCategoryAction(value), "Categoría agregada", () => setName(""));
  }

  function startEdit(category: Category) {
    setEditingId(category.id);
    setEditName(category.name);
  }

  function saveEdit(event: React.FormEvent, category: Category) {
    event.preventDefault();
    const value = editName.trim();
    if (!value || value === category.name) {
      setEditingId(null);
      return;
    }
    run(
      () => renameCategoryAction(category.id, value),
      "Categoría renombrada",
      () => setEditingId(null),
    );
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
        {categories.map((category, index) => (
          <li
            key={category.id}
            className="flex items-center justify-between gap-2 px-3 py-2"
          >
            {editingId === category.id ? (
              <form
                onSubmit={(event) => saveEdit(event, category)}
                className="flex min-w-0 flex-1 items-center gap-1.5"
              >
                <Input
                  value={editName}
                  onChange={(event) => setEditName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setEditingId(null);
                  }}
                  aria-label={`Nuevo nombre para ${category.name}`}
                  className="h-8"
                  autoFocus
                />
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon"
                  disabled={pending}
                  aria-label="Guardar nombre"
                >
                  <Check className="size-4" aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditingId(null)}
                  aria-label="Cancelar edición"
                >
                  <X className="size-4" aria-hidden />
                </Button>
              </form>
            ) : (
              <>
                <span className="min-w-0 truncate text-sm">{category.name}</span>
                <div className="flex shrink-0 items-center">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => run(() => moveCategoryAction(category.id, "up"))}
                    disabled={pending || index === 0}
                    aria-label={`Subir ${category.name}`}
                  >
                    <ArrowUp className="size-4" aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => run(() => moveCategoryAction(category.id, "down"))}
                    disabled={pending || index === categories.length - 1}
                    aria-label={`Bajar ${category.name}`}
                  >
                    <ArrowDown className="size-4" aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => startEdit(category)}
                    disabled={pending}
                    aria-label={`Renombrar ${category.name}`}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={pending}
                        aria-label={`Eliminar categoría ${category.name}`}
                      >
                        <Trash2 className="size-4 text-destructive" aria-hidden />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>¿Eliminar esta categoría?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Se eliminará <strong>{category.name}</strong>. Si algún
                          ejemplar la usa, no se podrá eliminar.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() =>
                            run(
                              () => deleteCategoryAction(category.id),
                              "Categoría eliminada",
                            )
                          }
                        >
                          Eliminar
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </>
            )}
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
