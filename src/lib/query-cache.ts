import "server-only";

import { SERVERLESS } from "./runtime";

/**
 * Caché en memoria para las consultas del catálogo.
 *
 * El catálogo se lee mucho y cambia poco (solo cuando el equipo edita), así
 * que cada combinación de búsqueda/filtros/página se calcula una vez y se
 * reutiliza hasta que una Server Action llama a invalidateCatalogCache().
 *
 * - Guarda la promesa, no el resultado: si llegan 50 visitas a la vez con la
 *   misma búsqueda, se hace una sola consulta y las 50 esperan esa.
 * - Vive en globalThis para que páginas y Server Actions (que pueden quedar en
 *   bundles distintos) compartan la misma instancia.
 * - Sirve para una instancia de la app (VM). En serverless (Netlify) hay
 *   varias instancias y una edición no limpiaría la caché de las demás, así
 *   que ahí se desactiva: con los índices, consultar la base cuesta pocos ms.
 */

type Entry = { value: Promise<unknown>; expires: number };

const TTL_MS = 5 * 60 * 1000; // red de seguridad si algo cambia por fuera de la app (seed, SQL a mano)
const MAX_ENTRIES = 1000;

const globalCache = globalThis as unknown as { __ccanQueryCache?: Map<string, Entry> };
const store = (globalCache.__ccanQueryCache ??= new Map<string, Entry>());

export function cachedQuery<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (SERVERLESS) return load();

  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expires > now) {
    // reinsertar la mueve al final: el Map queda ordenado de menos a más usada
    store.delete(key);
    store.set(key, hit);
    return hit.value as Promise<T>;
  }

  const value = load();
  // un error no se guarda: la siguiente petición vuelve a intentar
  value.catch(() => {
    if (store.get(key)?.value === value) store.delete(key);
  });

  store.delete(key);
  if (store.size >= MAX_ENTRIES) {
    const leastUsed = store.keys().next().value;
    if (leastUsed !== undefined) store.delete(leastUsed);
  }
  store.set(key, { value, expires: now + TTL_MS });
  return value;
}

/** Vacía la caché. Llamar después de cualquier cambio en ejemplares o categorías. */
export function invalidateCatalogCache(): void {
  store.clear();
}
