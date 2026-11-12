/**
 * ¿El error es una violación de restricción UNIQUE de Postgres (23505)?
 *
 * Drizzle envuelve los errores del driver en DrizzleQueryError, así que el
 * código viene en `error.cause.code`; se revisa también `error.code` por si
 * el error llega directo del driver.
 */
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && typeof current === "object" && current !== null; depth++) {
    if ((current as { code?: unknown }).code === "23505") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}
