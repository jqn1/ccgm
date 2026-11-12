"use client";

import { CheckCircle2, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ITEM_SORTS, SORT_LABELS } from "@/lib/constants";
import type { Category } from "@/lib/schema";
import { cn } from "@/lib/utils";

const TYPE_OPTIONS = [
  { value: "todos", label: "Todos" },
  { value: "libro", label: "Libros" },
  { value: "fanzine", label: "Fanzines" },
] as const;

const DEFAULTS: Record<string, string> = {
  type: "todos",
  category: "todas",
  orden: "titulo",
};

export function CatalogFilters({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const currentType = searchParams.get("type") ?? "todos";
  const currentCategory = searchParams.get("category") ?? "todas";
  const currentSort = searchParams.get("orden") ?? "titulo";
  const onlyAvailable = searchParams.get("disponible") === "si";
  const [query, setQuery] = useState(searchParams.get("q") ?? "");

  function apply(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    // cualquier cambio de filtro vuelve a la primera página
    params.delete("pagina");
    for (const [key, value] of Object.entries(updates)) {
      // el valor por defecto de cada filtro se omite de la URL; en `q` no hay
      // valores especiales (buscar "todos" o "titulo" es una búsqueda válida)
      if (!value || value === DEFAULTS[key]) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  const hasFilters =
    Boolean(searchParams.get("q")) ||
    Boolean(searchParams.get("type")) ||
    Boolean(searchParams.get("category")) ||
    Boolean(searchParams.get("disponible")) ||
    Boolean(searchParams.get("orden"));

  return (
    <div className="space-y-3">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          apply({ q: query.trim() || null });
        }}
        className="flex gap-2"
      >
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            name="q"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por título, autor o categoría…"
            aria-label="Buscar en el catálogo"
            className="h-11 pl-9 text-base"
          />
        </div>
        <Button type="submit" size="lg" className="h-11" disabled={isPending}>
          Buscar
        </Button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Filtrar por tipo"
          className="flex rounded-lg border p-0.5"
        >
          {TYPE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => apply({ type: option.value })}
              aria-pressed={currentType === option.value}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition-colors",
                currentType === option.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <Select
          value={currentCategory}
          onValueChange={(value) => apply({ category: value })}
        >
          <SelectTrigger
            className="h-9 w-full min-w-44 sm:w-auto"
            aria-label="Filtrar por categoría"
          >
            <SelectValue placeholder="Categoría" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas las categorías</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={String(category.id)}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <button
          type="button"
          onClick={() => apply({ disponible: onlyAvailable ? null : "si" })}
          aria-pressed={onlyAvailable}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors",
            onlyAvailable
              ? "border-emerald-600/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <CheckCircle2 className="size-4" aria-hidden /> Solo disponibles
        </button>

        <Select value={currentSort} onValueChange={(value) => apply({ orden: value })}>
          <SelectTrigger className="h-9 w-full min-w-44 sm:w-auto" aria-label="Ordenar">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ITEM_SORTS.map((sort) => (
              <SelectItem key={sort} value={sort}>
                {SORT_LABELS[sort]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery("");
              startTransition(() => router.push(pathname, { scroll: false }));
            }}
          >
            <X aria-hidden /> Limpiar
          </Button>
        ) : null}
      </div>
    </div>
  );
}
