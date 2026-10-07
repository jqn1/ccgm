/**
 * Utilidades de ISBN: limpieza, normalización ISBN-10 ↔ 13 y validación
 * de dígito verificador (EAN-13). Puras y testeables.
 */

export function cleanIsbn(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}

export function isValidIsbn10(isbn: string): boolean {
  const value = cleanIsbn(isbn);
  if (!/^\d{9}[\dX]$/.test(value)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(value[i]) * (10 - i);
  }
  sum += value[9] === "X" ? 10 : Number(value[9]);
  return sum % 11 === 0;
}

export function isValidIsbn13(isbn: string): boolean {
  const value = cleanIsbn(isbn);
  if (!/^\d{13}$/.test(value)) return false;
  let sum = 0;
  for (let i = 0; i < 13; i++) {
    sum += Number(value[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return sum % 10 === 0;
}

/** Convierte ISBN-10 válido a ISBN-13. */
export function isbn10To13(isbn: string): string {
  const value = cleanIsbn(isbn);
  const base = `978${value.slice(0, 9)}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return `${base}${check}`;
}

/**
 * Normaliza cualquier entrada a un ISBN-13 cuando es posible.
 * Devuelve null si no es un ISBN válido.
 */
export function normalizeIsbn(input: string): string | null {
  const value = cleanIsbn(input);
  if (isValidIsbn13(value)) {
    if (!value.startsWith("978") && !value.startsWith("979")) return null;
    return value;
  }
  if (isValidIsbn10(value)) {
    return isbn10To13(value);
  }
  return null;
}

export function isValidIsbn(input: string): boolean {
  return normalizeIsbn(input) !== null;
}

/** Formato legible: 978-956-123-456-7 (agrupación simple). */
export function formatIsbn(isbn: string): string {
  const value = cleanIsbn(isbn);
  if (value.length !== 13) return isbn;
  return `${value.slice(0, 3)}-${value.slice(3, 6)}-${value.slice(6, 9)}-${value.slice(9, 12)}-${value.slice(12)}`;
}
