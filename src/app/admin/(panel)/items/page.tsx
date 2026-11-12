import { Plus, Search, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AdminBreadcrumbs } from "@/components/admin/admin-breadcrumbs";
import { AutoSubmitSelect } from "@/components/admin/auto-submit-select";
import { ItemRowActions } from "@/components/admin/item-row-actions";
import { CoverImage } from "@/components/catalog/cover-image";
import { PaginationNav } from "@/components/pagination-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { parseCatalogParams, type SearchParams } from "@/lib/catalog-params";
import { ITEM_SORTS, SORT_LABELS } from "@/lib/constants";
import { listCategories, listItemsPage } from "@/lib/items";

export const metadata: Metadata = {
  title: "Ejemplares",
};

const PAGE_SIZE = 50;

type Props = {
  searchParams: Promise<SearchParams>;
};

export default async function AdminItemsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const { filters, page } = parseCatalogParams(sp);
  const [result, categories] = await Promise.all([
    listItemsPage(filters, page, PAGE_SIZE),
    listCategories(),
  ]);
  const { items } = result;

  const hasFilters = Boolean(
    filters.q || filters.type || filters.categoryId || filters.available !== undefined,
  );
  const availableValue =
    filters.available === true ? "si" : filters.available === false ? "no" : "";

  return (
    <div className="space-y-4">
      <div>
        <AdminBreadcrumbs items={[{ label: "Ejemplares" }]} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Ejemplares</h1>
            <p className="text-sm text-muted-foreground">
              {result.total} {result.total === 1 ? "resultado" : "resultados"}
              {filters.q
                ? result.fuzzy
                  ? ` parecidos a “${filters.q}” (sin coincidencias exactas)`
                  : ` para “${filters.q}”`
                : ""}
              {result.pageCount > 1
                ? ` · mostrando ${(result.page - 1) * PAGE_SIZE + 1}–${
                    (result.page - 1) * PAGE_SIZE + items.length
                  }`
                : ""}
              .
            </p>
          </div>
          <Button asChild>
            <Link href="/admin/items/new">
              <Plus aria-hidden /> Nuevo ejemplar
            </Link>
          </Button>
        </div>
      </div>

      <form method="get" className="space-y-2">
        <div className="flex max-w-xl gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              name="q"
              type="search"
              defaultValue={filters.q ?? ""}
              placeholder="Buscar por título, autor, ISBN o código…"
              className="pl-9"
              aria-label="Buscar ejemplares"
            />
          </div>
          <Button type="submit" variant="outline">
            Buscar
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AutoSubmitSelect
            name="type"
            defaultValue={filters.type ?? ""}
            aria-label="Filtrar por tipo"
          >
            <option value="">Todos los tipos</option>
            <option value="libro">Libros</option>
            <option value="fanzine">Fanzines</option>
          </AutoSubmitSelect>
          <AutoSubmitSelect
            name="category"
            defaultValue={filters.categoryId ? String(filters.categoryId) : ""}
            aria-label="Filtrar por categoría"
          >
            <option value="">Todas las categorías</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </AutoSubmitSelect>
          <AutoSubmitSelect
            name="disponible"
            defaultValue={availableValue}
            aria-label="Filtrar por disponibilidad"
          >
            <option value="">Disponibles y no disponibles</option>
            <option value="si">Solo disponibles</option>
            <option value="no">Solo no disponibles</option>
          </AutoSubmitSelect>
          <AutoSubmitSelect
            name="orden"
            defaultValue={filters.sort}
            aria-label="Ordenar por"
          >
            {ITEM_SORTS.map((sort) => (
              <option key={sort} value={sort}>
                Orden: {SORT_LABELS[sort]}
              </option>
            ))}
          </AutoSubmitSelect>
          {hasFilters ? (
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/items">
                <X aria-hidden /> Limpiar
              </Link>
            </Button>
          ) : null}
        </div>
      </form>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Listado</CardTitle>
          <CardDescription>
            Activa o desactiva la disponibilidad con el interruptor. Toca el
            código para ver la ficha pública.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-14">Portada</TableHead>
                  <TableHead>Código</TableHead>
                  <TableHead>Título / Autor</TableHead>
                  <TableHead>Categoría</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Disponible / Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="h-12 w-9 overflow-hidden rounded border">
                        <CoverImage
                          coverPath={item.coverPath}
                          title={item.title}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      <Link
                        href={`/libro/${item.locationCode}`}
                        target="_blank"
                        className="underline-offset-4 hover:underline"
                        title="Ver ficha pública"
                      >
                        {item.locationCode}
                      </Link>
                    </TableCell>
                    <TableCell className="min-w-48">
                      <Link
                        href={`/admin/items/${item.id}`}
                        className="block max-w-72 truncate text-sm font-medium underline-offset-4 hover:underline"
                      >
                        {item.title}
                      </Link>
                      <p className="max-w-72 truncate text-xs text-muted-foreground">
                        {item.authors}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {item.categoryName}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="capitalize">
                        {item.type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <ItemRowActions
                        id={item.id}
                        title={item.title}
                        available={item.available}
                      />
                    </TableCell>
                  </TableRow>
                ))}
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      No hay ejemplares que coincidan con la búsqueda.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
          <PaginationNav
            pathname="/admin/items"
            searchParams={sp}
            page={result.page}
            pageCount={result.pageCount}
          />
        </CardContent>
      </Card>
    </div>
  );
}
