import {
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  Plus,
  Tags,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { CoverImage } from "@/components/catalog/cover-image";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getDashboardStats, getRecentItems } from "@/lib/items";

export const metadata: Metadata = {
  title: "Panel",
};

const dateFormatter = new Intl.DateTimeFormat("es-CL", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export default async function AdminDashboardPage() {
  const [stats, recent] = await Promise.all([
    getDashboardStats(),
    getRecentItems(6),
  ]);

  const cards = [
    {
      label: "Ejemplares",
      value: stats.totalItems,
      icon: BookOpen,
      hint: "en el catálogo",
    },
    {
      label: "Disponibles",
      value: stats.availableItems,
      icon: CheckCircle2,
      hint: "para lectura presencial",
    },
    {
      label: "Categorías",
      value: stats.totalCategories,
      icon: Tags,
      hint: "lista cerrada",
    },
    {
      label: "Visitas (14 días)",
      value: stats.visitsLast14Days,
      icon: Eye,
      hint: "meta: ≥ 30",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Panel</h1>
          <p className="text-sm text-muted-foreground">
            Resumen del catálogo de la biblioteca.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/items/new">
            <Plus aria-hidden /> Nuevo ejemplar
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <card.icon className="size-3.5" aria-hidden />
                {card.label}
              </CardDescription>
              <CardTitle className="text-2xl tabular-nums">{card.value}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">{card.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Últimos ingresos</CardTitle>
            <CardDescription>Los ejemplares más recientes del catálogo.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recent.map((item) => (
              <div key={item.id} className="flex items-center gap-3">
                <div className="h-14 w-10 shrink-0 overflow-hidden rounded border">
                  <CoverImage coverPath={item.coverPath} title={item.title} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.authors} · {item.locationCode}
                  </p>
                </div>
                <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
                  {dateFormatter.format(item.createdAt)}
                </span>
              </div>
            ))}
            {recent.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aún no hay ejemplares. Agrega el primero.
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Respaldo de datos</CardTitle>
            <CardDescription>
              Descarga la colección completa en cualquier momento.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button variant="outline" asChild>
              <a href="/api/export/csv" download>
                <Download aria-hidden /> Exportar CSV
              </a>
            </Button>
            <Button variant="outline" asChild>
              <a href="/api/export/json" download>
                <Download aria-hidden /> Exportar JSON
              </a>
            </Button>
            <p className="text-xs text-muted-foreground">
              También puedes respaldar la base completa con pg_dump (ver README).
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
