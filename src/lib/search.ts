/**
 * Convierte lo que escribe la persona en términos de búsqueda:
 * "  Pablo   NERUDA, " → ["Pablo", "NERUDA"].
 *
 * Cada término debe aparecer en algún campo (título, autor, categoría, ISBN o
 * código), así "neruda pablo" encuentra "Neruda, Pablo" y "cien soledad"
 * encuentra "Cien años de soledad". Tildes y mayúsculas las resuelve la base
 * (unaccent + ILIKE).
 */
const MAX_TERMS = 8;

export function searchTerms(query: string): string[] {
  return query
    .split(/[\s,;:.!?¡¿"“”«»()]+/)
    .map((term) => term.trim())
    .filter(Boolean)
    .map((term) =>
      // un ISBN escrito con guiones (978-956-…) se busca sin ellos
      /^[\d-]+[xX]?$/.test(term) && /\d/.test(term) ? term.replace(/-/g, "") : term,
    )
    .slice(0, MAX_TERMS);
}
