import { ArrowLeft, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AvailabilityBadge } from "@/components/catalog/availability-badge";
import { CoverImage } from "@/components/catalog/cover-image";
import { Badge } from "@/components/ui/badge";
import { SITE } from "@/lib/constants";
import { formatIsbn } from "@/lib/isbn";
import { getItemByCode } from "@/lib/items";

type Props = {
  params: Promise<{ code: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const item = await getItemByCode(code);
  if (!item) return { title: "Ejemplar no encontrado", robots: { index: false } };
  const description = `${item.title} — ${item.authors}. ${item.categoryName}. ${
    item.available ? "Disponible" : "No disponible"
  } para lectura presencial.`;
  const path = `/libro/${item.locationCode}`;
  return {
    title: item.title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "book",
      url: path,
      title: item.title,
      description,
      images: item.coverPath
        ? [{ url: `/uploads/${item.coverPath}`, alt: `Portada de ${item.title}` }]
        : undefined,
    },
  };
}

export default async function BookPage({ params }: Props) {
  const { code } = await params;
  const item = await getItemByCode(code);
  if (!item) notFound();

  const details: { label: string; value: string }[] = [
    { label: "Categoría", value: item.categoryName },
    { label: "Tipo", value: item.type === "libro" ? "Libro" : "Fanzine" },
  ];
  if (item.year) details.push({ label: "Año", value: String(item.year) });
  if (item.isbn) details.push({ label: "ISBN", value: formatIsbn(item.isbn) });
  details.push({ label: "Código", value: item.locationCode });

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> Volver al catálogo
      </Link>

      <article className="grid gap-6 sm:grid-cols-[minmax(0,240px)_1fr] sm:gap-10">
        <div className="mx-auto w-full max-w-[240px] sm:mx-0">
          <div className="aspect-[2/3] overflow-hidden rounded-xl border shadow-sm">
            <CoverImage coverPath={item.coverPath} title={item.title} eager />
          </div>
        </div>

        <div className="min-w-0 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="capitalize">
                {item.type}
              </Badge>
              <AvailabilityBadge available={item.available} />
            </div>
            <h1 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
              {item.title}
            </h1>
            <p className="text-base text-muted-foreground">{item.authors}</p>
          </div>

          <div
            className={
              item.available
                ? "rounded-lg border border-emerald-600/25 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
                : "rounded-lg border bg-muted px-4 py-3 text-sm text-muted-foreground"
            }
          >
            {item.available ? (
              <p>
                <strong>Disponible para lectura presencial</strong> en la
                biblioteca del centro cultural.
              </p>
            ) : (
              <p>
                <strong>Actualmente no disponible.</strong>{" "}
                {SITE.instagramUrl ? (
                  <>
                    Puedes consultar por{" "}
                    <a
                      href={SITE.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium underline underline-offset-2"
                    >
                      Instagram
                    </a>{" "}
                    al centro cultural.
                  </>
                ) : (
                  "Puedes consultar directamente en el centro cultural."
                )}
              </p>
            )}
          </div>

          {item.description ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              {item.description}
            </p>
          ) : null}

          <dl className="grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            {details.map((detail) => (
              <div key={detail.label} className="flex justify-between gap-4 border-b py-2">
                <dt className="text-muted-foreground">{detail.label}</dt>
                <dd className="text-right font-medium">{detail.value}</dd>
              </div>
            ))}
          </dl>

          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="size-3.5" aria-hidden />
            Ubicación en estantería: {item.locationCode}
          </p>
        </div>
      </article>
    </div>
  );
}
