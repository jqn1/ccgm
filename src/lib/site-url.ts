import "server-only";

import { headers } from "next/headers";

/**
 * URL pública del sitio (sin "/" final), para sitemap, robots y metadatos.
 *
 * En producción viene de SITE_URL (docker-compose.prod.yml la arma con
 * DOMAIN). Si no está definida (desarrollo, túnel de pruebas) se deduce del
 * propio request, para que los enlaces apunten a la URL que se está usando.
 */
export async function siteUrl(): Promise<string> {
  const fromEnv = process.env.SITE_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}
