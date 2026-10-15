export const SITE = {
  name: "Biblioteca Centro Cultural Villa Alemana",
  shortName: "Biblioteca CCVA",
  description:
    "Catálogo digital de libros y fanzines de la biblioteca del Centro Cultural Villa Alemana. Consulta la colección y su disponibilidad para lectura presencial.",
  location: "Villa Alemana, Chile",
  // Datos de contacto del centro cultural. Se muestran en el pie de página y
  // en las fichas solo si están definidos (completar con los datos reales).
  instagramUrl: null as string | null, // ej. "https://www.instagram.com/<cuenta>/"
  address: null as string | null, // ej. "Calle 123, Villa Alemana"
  hours: null as string | null, // ej. "Martes a sábado, 10:00 a 18:00"
} as const;

export const ITEM_TYPES = [
  { value: "libro", label: "Libro", prefix: "L" },
  { value: "fanzine", label: "Fanzine", prefix: "Z" },
] as const;

export type ItemType = (typeof ITEM_TYPES)[number]["value"];

export function itemTypeLabel(type: ItemType): string {
  return ITEM_TYPES.find((t) => t.value === type)?.label ?? type;
}

export const ITEM_SORTS = ["titulo", "recientes", "codigo"] as const;
export type ItemSort = (typeof ITEM_SORTS)[number];

export const SORT_LABELS: Record<ItemSort, string> = {
  titulo: "Título (A–Z)",
  recientes: "Recién llegados",
  codigo: "Código de ubicación",
};

/**
 * Nombres de portada que genera la app: subidas (lib/covers.ts) y las del
 * seed. Se valida al guardar para que nadie apunte a otro archivo.
 */
export const COVER_NAME_PATTERN = /^(cover-\d+-[0-9a-f]{8}|seed-\d{3})\.webp$/;
