export const SITE = {
  name: "Biblioteca Centro Cultural Villa Alemana",
  shortName: "Biblioteca CCVA",
  description:
    "Catálogo digital de libros y fanzines de la biblioteca del Centro Cultural Villa Alemana. Consulta la colección y su disponibilidad para lectura presencial.",
  location: "Villa Alemana, Chile",
} as const;

export const ITEM_TYPES = [
  { value: "libro", label: "Libro", prefix: "L" },
  { value: "fanzine", label: "Fanzine", prefix: "Z" },
] as const;

export type ItemType = (typeof ITEM_TYPES)[number]["value"];

export function itemTypeLabel(type: ItemType): string {
  return ITEM_TYPES.find((t) => t.value === type)?.label ?? type;
}
