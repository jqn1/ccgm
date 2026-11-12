import type { MetadataRoute } from "next";

import { listSitemapEntries } from "@/lib/items";
import { siteUrl } from "@/lib/site-url";

/**
 * Portada del catálogo + una entrada por ficha (/libro/CÓDIGO), para que los
 * buscadores encuentren cada libro y fanzine. Se genera en cada request (usa
 * la base y la URL pública), pero la consulta pasa por la caché del catálogo.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [base, entries] = await Promise.all([siteUrl(), listSitemapEntries()]);
  const lastUpdate = entries.reduce<Date | undefined>(
    (latest, entry) => (!latest || entry.updatedAt > latest ? entry.updatedAt : latest),
    undefined,
  );

  return [
    {
      url: `${base}/`,
      lastModified: lastUpdate,
      changeFrequency: "weekly",
      priority: 1,
    },
    ...entries.map((entry) => ({
      url: `${base}/libro/${encodeURIComponent(entry.locationCode)}`,
      lastModified: entry.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
