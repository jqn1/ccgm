import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { pageHref, type SearchParams } from "@/lib/catalog-params";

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

  return (
    <nav
      aria-label="Paginación"
      className="flex items-center justify-center gap-2 pt-2"
    >
      {page > 1 ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={pageHref(pathname, searchParams, page - 1)} rel="prev">
            <ChevronLeft aria-hidden /> Anterior
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          <ChevronLeft aria-hidden /> Anterior
        </Button>
      )}
      <span className="px-2 text-sm tabular-nums text-muted-foreground">
        Página {page} de {pageCount}
      </span>
      {page < pageCount ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={pageHref(pathname, searchParams, page + 1)} rel="next">
            Siguiente <ChevronRight aria-hidden />
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          Siguiente <ChevronRight aria-hidden />
        </Button>
      )}
    </nav>
  );
}
