/**
 * Dónde corre la app. CCAN_SERVERLESS lo fija next.config.ts al compilar:
 * vale "1" en Netlify (o con SERVERLESS=1), donde no hay disco persistente y
 * pueden correr varias instancias a la vez.
 */
export const SERVERLESS = process.env.CCAN_SERVERLESS === "1";

export type CoverStorage = "fs" | "db";

/**
 * Dónde se guardan las portadas: "fs" (carpeta data/uploads, VM y
 * desarrollo) o "db" (tabla covers). Se puede forzar con COVER_STORAGE.
 */
export function coverStorage(): CoverStorage {
  const value = process.env.COVER_STORAGE;
  if (value === "fs" || value === "db") return value;
  return SERVERLESS ? "db" : "fs";
}
