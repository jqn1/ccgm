import type { Metadata } from "next";
import { Suspense } from "react";
import { BookX } from "lucide-react";

import { CatalogFilters } from "@/components/catalog/catalog-filters";
import { ItemCard } from "@/components/catalog/item-card";
import { VisitTracker } from "@/components/catalog/visit-tracker";
import { PaginationNav } from "@/components/pagination-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { parseCatalogParams, type SearchParams } from "@/lib/catalog-params";
import { listCategories, listItemsPage } from "@/lib/items";

export const metadata: Metadata = {
  title: "Catálogo",
};

// 30 cabe justo en las grillas de 2, 3 y 5 columnas
const PAGE_SIZE = 30;

type Props = {
  searchParams: Promise<SearchParams>;
};

export default async function HomePage({ searchParams }: Props) {
  const sp = await searchParams;
  const { filters, page } = parseCatalogParams(sp);

  const [categories, result] = await Promise.all([
    listCategories(),
    // los no disponibles quedan al final, después de todos los disponibles
    listItemsPage({ ...filters, availableFirst: true }, page, PAGE_SIZE),
  ]);
  const results = result.items;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-8">
      <VisitTracker />

      <section className="mb-6 space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Catálogo de la biblioteca
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          Libros y fanzines del Centro Cultural Villa Alemana. La colección es de
          lectura presencial: revisa la disponibilidad antes de tu visita.
        </p>
      </section>

      <Suspense fallback={<Skeleton className="h-28 w-full" />}>
        <CatalogFilters categories={categories} />
      </Suspense>

      {result.fuzzy ? (
        <p
          role="status"
          className="mt-5 rounded-lg border border-amber-500/40 bg-amber-50 px-4 py-2.5 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100"
        >
          No encontramos <strong>“{filters.q}”</strong> tal cual. Te mostramos los
          resultados más parecidos; revisa si hay algún error de escritura.
        </p>
      ) : null}

      <div className="mt-5 flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{result.total}</span>{" "}
          {result.total === 1 ? "ejemplar" : "ejemplares"}
          {result.availableTotal > 0 && filters.available === undefined
            ? ` · ${result.availableTotal} disponibles`
            : null}
          {result.pageCount > 1
            ? ` · página ${result.page} de ${result.pageCount}`
            : null}
        </p>
      </div>

      {results.length === 0 ? (
        <div className="mt-8 flex flex-col items-center gap-3 rounded-xl border border-dashed py-16 text-center">
          <BookX className="size-10 text-muted-foreground" aria-hidden />
          <div>
            <p className="font-medium">No encontramos ejemplares</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Prueba con otro término o quita los filtros.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {results.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}

      <div className="mt-8">
        <PaginationNav
          pathname="/"
          searchParams={sp}
          page={result.page}
          pageCount={result.pageCount}
        />
      </div>
    </div>
  );
}
