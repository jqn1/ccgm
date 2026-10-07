import { Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ItemRowActions } from "@/components/admin/item-row-actions";
import { CoverImage } from "@/components/catalog/cover-image";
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
import { listItems } from "@/lib/items";

export const metadata: Metadata = {
  title: "Ejemplares",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminItemsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const qParam = sp.q;
  const q = (Array.isArray(qParam) ? qParam[0] : qParam)?.trim() || undefined;
  const items = await listItems({ q });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Ejemplares</h1>
          <p className="text-sm text-muted-foreground">
            {items.length} {items.length === 1 ? "resultado" : "resultados"}
            {q ? ` para “${q}”` : ""}.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/items/new">
            <Plus aria-hidden /> Nuevo ejemplar
          </Link>
        </Button>
      </div>

      <form method="get" className="flex max-w-md gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Buscar por título, autor o código…"
            className="pl-9"
            aria-label="Buscar ejemplares"
          />
        </div>
        <Button type="submit" variant="outline">
          Buscar
        </Button>
      </form>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Listado</CardTitle>
          <CardDescription>
            Activa o desactiva la disponibilidad con el interruptor.
          </CardDescription>
        </CardHeader>
        <CardContent>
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
                      {item.locationCode}
                    </TableCell>
                    <TableCell className="min-w-48">
                      <p className="max-w-72 truncate text-sm font-medium">
                        {item.title}
                      </p>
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
        </CardContent>
      </Card>
    </div>
  );
}
