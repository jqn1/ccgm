import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { pageHref, type SearchParams } from "@/lib/catalog-params";
import { cn } from "@/lib/utils";

/**
 * Páginas a mostrar: siempre la primera, la última y las vecinas de la
 * actual; los saltos se marcan con "…". Ej. en la 6 de 12: 1 … 5 6 7 … 12
 */
function visiblePages(page: number, pageCount: number): (number | "gap")[] {
  const pages = new Set([1, pageCount, page - 1, page, page + 1]);
  // evita un "…" que esconda una sola página (1 … 3 → 1 2 3)
  if (page - 1 === 3) pages.add(2);
  if (page + 1 === pageCount - 2) pages.add(pageCount - 1);

  const sorted = [...pages]
    .filter((p) => p >= 1 && p <= pageCount)
    .sort((a, b) => a - b);

  const result: (number | "gap")[] = [];
  for (const p of sorted) {
    const prev = result.at(-1);
    if (typeof prev === "number" && p - prev > 1) result.push("gap");
    result.push(p);
  }
  return result;
}

const itemClass =
  "inline-flex h-9 min-w-9 items-center justify-center gap-1 border bg-background px-3 text-sm transition-colors";

/** Paginación con enlaces normales: funciona sin JS y se puede compartir. */
export function PaginationNav({
  pathname,
  searchParams,
  page,
  pageCount,
}: {
  pathname: string;
  searchParams: SearchParams;
  page: number;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;

  const href = (p: number) => pageHref(pathname, searchParams, p);

  return (
    <nav aria-label="Paginación" className="flex justify-center pt-2">
      <ul className="flex -space-x-px">
        <li className="first:[&>*]:rounded-l-md last:[&>*]:rounded-r-md">
          {page > 1 ? (
            <Link
              href={href(page - 1)}
              rel="prev"
              className={cn(itemClass, "hover:bg-muted")}
            >
              <ChevronLeft className="size-4" aria-hidden />
              <span className="hidden sm:inline">Anterior</span>
              <span className="sr-only sm:hidden">Página anterior</span>
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className={cn(itemClass, "pointer-events-none text-muted-foreground/50")}
            >
              <ChevronLeft className="size-4" aria-hidden />
              <span className="hidden sm:inline">Anterior</span>
            </span>
          )}
        </li>

        {visiblePages(page, pageCount).map((p, index) => (
          <li key={p === "gap" ? `gap-${index}` : p} className="first:[&>*]:rounded-l-md last:[&>*]:rounded-r-md">
            {p === "gap" ? (
              <span className={cn(itemClass, "px-2 text-muted-foreground")} aria-hidden>
                …
              </span>
            ) : p === page ? (
              <span
                aria-current="page"
                className={cn(
                  itemClass,
                  "relative z-10 border-primary bg-primary font-medium text-primary-foreground",
                )}
              >
                {p}
              </span>
            ) : (
              <Link
                href={href(p)}
                aria-label={`Página ${p}`}
                className={cn(itemClass, "hover:bg-muted")}
              >
                {p}
              </Link>
            )}
          </li>
        ))}

        <li className="first:[&>*]:rounded-l-md last:[&>*]:rounded-r-md">
          {page < pageCount ? (
            <Link
              href={href(page + 1)}
              rel="next"
              className={cn(itemClass, "hover:bg-muted")}
            >
              <span className="hidden sm:inline">Siguiente</span>
              <span className="sr-only sm:hidden">Página siguiente</span>
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className={cn(itemClass, "pointer-events-none text-muted-foreground/50")}
            >
              <span className="hidden sm:inline">Siguiente</span>
              <ChevronRight className="size-4" aria-hidden />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}
