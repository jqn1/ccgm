import { ITEM_SORTS, type ItemSort, type ItemType } from "./constants";
import type { ItemFilters } from "./items";

export type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value ?? undefined;
}

/**
 * Lee los filtros de la URL (compartidos por el catálogo y el panel):
 * q, type, category, disponible=si|no, orden, pagina.
 */
export function parseCatalogParams(
  sp: SearchParams,
  defaultSort: ItemSort = "titulo",
): { filters: ItemFilters; page: number } {
  const q = first(sp.q)?.trim() || undefined;

  const typeParam = first(sp.type);
  const type =
    typeParam === "libro" || typeParam === "fanzine"
      ? (typeParam as ItemType)
      : undefined;

  const categoryParam = first(sp.category);
  const categoryId =
    categoryParam && /^\d+$/.test(categoryParam) ? Number(categoryParam) : undefined;

  const availableParam = first(sp.disponible);
  const available =
    availableParam === "si" ? true : availableParam === "no" ? false : undefined;

  const sortParam = first(sp.orden);
  const sort = (ITEM_SORTS as readonly string[]).includes(sortParam ?? "")
    ? (sortParam as ItemSort)
    : defaultSort;

  const pageParam = first(sp.pagina);
  const page = pageParam && /^\d+$/.test(pageParam) ? Math.max(1, Number(pageParam)) : 1;

  return { filters: { q, type, categoryId, available, sort }, page };
}

/** Construye la URL de otra página conservando el resto de los filtros. */
export function pageHref(pathname: string, sp: SearchParams, page: number): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    const v = first(value);
    if (v && key !== "pagina") params.set(key, v);
  }
  if (page > 1) params.set("pagina", String(page));
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}
