import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  lt,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import { db } from "./db";
import { isUniqueViolation } from "./db-errors";
import { cachedQuery } from "./query-cache";
import { searchTerms } from "./search";
import type { ItemSort, ItemType } from "./constants";
import type { Item } from "./schema";
import { categories, items, visits } from "./schema";

// search_text es interno de la búsqueda: no se envía a las páginas
export type ItemWithCategory = Omit<Item, "searchText"> & { categoryName: string };

export type { ItemSort };

export type ItemFilters = {
  q?: string;
  type?: ItemType;
  categoryId?: number;
  available?: boolean;
  sort?: ItemSort;
  /** muestra primero los disponibles y al final los no disponibles */
  availableFirst?: boolean;
};

export type ItemPage = {
  items: ItemWithCategory[];
  /** total de resultados con los filtros aplicados */
  total: number;
  /** cuántos de esos resultados están disponibles */
  availableTotal: number;
  page: number;
  pageCount: number;
  /** true si no hubo coincidencias exactas y se muestran resultados parecidos */
  fuzzy: boolean;
};

export type ItemInput = {
  title: string;
  authors: string;
  type: ItemType;
  categoryId: number;
  year?: number;
  isbn?: string;
  description?: string;
  coverPath: string;
  available: boolean;
  locationCode?: string;
};

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (m) => `\\${m}`);
}

const itemWithCategoryColumns = {
  id: items.id,
  locationCode: items.locationCode,
  title: items.title,
  authors: items.authors,
  type: items.type,
  categoryId: items.categoryId,
  year: items.year,
  isbn: items.isbn,
  coverPath: items.coverPath,
  description: items.description,
  available: items.available,
  createdAt: items.createdAt,
  updatedAt: items.updatedAt,
  categoryName: categories.name,
};

/*
 * Búsqueda
 *
 * 1. Exacta: cada palabra debe aparecer (sin tildes ni mayúsculas) en el
 *    texto precalculado `search_text` o en el nombre de la categoría.
 *    Usa el índice GIN de trigramas: no recorre la tabla completa.
 * 2. Por similitud: solo si la exacta no encontró nada. Tolera faltas de
 *    ortografía ("garsia" → "García") con pg_trgm, también indexado.
 */

/** Similitud mínima por palabra (0–1). Medida con el catálogo real: "poecia"→"poesía" da 0,43. */
const FUZZY_MIN_SIMILARITY = 0.4;
/** Se descartan resultados muy por debajo del mejor (ruido como "rayuel" → "Ray"). */
const FUZZY_MAX_GAP = 0.2;
/** Tope de candidatos: la similitud solo tiene sentido para los mejores. */
const FUZZY_MAX_CANDIDATES = 200;
/** Palabras más cortas no aportan trigramas útiles y solo meten ruido. */
const FUZZY_MIN_TERM_LENGTH = 3;

type TermMatches = { terms: string[]; categoryIds: number[][] };

/**
 * Categorías que coinciden con cada palabra. La tabla tiene pocas filas, así
 * que se resuelve en una sola consulta y luego se filtra items por id (usa
 * índice); un OR contra la tabla unida obligaría a recorrer todos los items.
 */
async function categoriesMatching(
  terms: string[],
  mode: "exact" | "fuzzy",
): Promise<number[][]> {
  const result = terms.map(() => [] as number[]);
  if (terms.length === 0) return result;

  const values = sql.join(
    terms.map((term, index) => sql`(${index}::int, ${term}::text)`),
    sql`, `,
  );
  const match =
    mode === "exact"
      ? sql`f_unaccent(lower(c.name)) like '%' || f_unaccent(lower(t.term)) || '%'`
      : sql`word_similarity(f_unaccent(lower(t.term)), f_unaccent(lower(c.name))) >= ${FUZZY_MIN_SIMILARITY}`;

  const rows = await db.execute<{ ord: number; id: number }>(sql`
    select t.ord, c.id
    from (values ${values}) as t(ord, term)
    join ${categories} c on ${match}
  `);
  for (const row of rows) result[Number(row.ord)].push(Number(row.id));
  return result;
}

async function exactTermMatches(q: string | undefined): Promise<TermMatches> {
  const terms = searchTerms(q ?? "").map(escapeLike);
  return { terms, categoryIds: await categoriesMatching(terms, "exact") };
}

/** Filtros de tipo y categoría elegidos por la persona (sin texto ni disponibilidad). */
function facetConditions(filters: ItemFilters): SQL[] {
  const conditions: SQL[] = [];
  if (filters.type) conditions.push(eq(items.type, filters.type));
  if (filters.categoryId) conditions.push(eq(items.categoryId, filters.categoryId));
  return conditions;
}

function exactTextConditions({ terms, categoryIds }: TermMatches): SQL[] {
  return terms.map((term, index) => {
    const inText = sql`${items.searchText} like '%' || f_unaccent(lower(${term})) || '%'`;
    const ids = categoryIds[index];
    return ids.length > 0 ? (or(inText, inArray(items.categoryId, ids)) as SQL) : inText;
  });
}

function availabilityCondition(filters: ItemFilters): SQL[] {
  return filters.available === undefined ? [] : [eq(items.available, filters.available)];
}

function orderFor({ sort, availableFirst }: ItemFilters): SQL[] {
  const byAvailability = availableFirst ? [desc(items.available)] : [];
  return [...byAvailability, ...orderBySort(sort)];
}

function orderBySort(sort: ItemSort | undefined): SQL[] {
  switch (sort) {
    case "recientes":
      return [desc(items.createdAt), desc(items.id)];
    case "codigo":
      return [asc(items.locationCode)];
    default:
      return [asc(items.title), asc(items.id)];
  }
}

/** Todos los ejemplares que cumplen los filtros (exportaciones). */
export async function listItems(filters: ItemFilters = {}): Promise<ItemWithCategory[]> {
  const text = exactTextConditions(await exactTermMatches(filters.q));
  const conditions = [...facetConditions(filters), ...text, ...availabilityCondition(filters)];
  return db
    .select(itemWithCategoryColumns)
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(...orderFor(filters));
}

/**
 * Una página de resultados más los totales, para catálogo y panel. Si una
 * búsqueda de texto no encuentra nada, prueba por similitud (`fuzzy: true`).
 * El resultado queda en caché hasta que alguien edita el catálogo.
 */
export async function listItemsPage(
  filters: ItemFilters,
  page: number,
  pageSize: number,
): Promise<ItemPage> {
  return cachedQuery(`page:${JSON.stringify([filters, page, pageSize])}`, async () => {
    const exact = await exactPage(filters, page, pageSize);
    if (exact.total > 0 || !filters.q) return exact;
    return (await fuzzyPage(filters, page, pageSize)) ?? exact;
  });
}

async function exactPage(
  filters: ItemFilters,
  page: number,
  pageSize: number,
): Promise<ItemPage> {
  const base = [
    ...facetConditions(filters),
    ...exactTextConditions(await exactTermMatches(filters.q)),
  ];

  // un solo conteo para el total y los disponibles
  const [counts] = await db
    .select({
      all: count(),
      available: sql<number>`count(*) filter (where ${items.available})`.mapWith(Number),
    })
    .from(items)
    .where(base.length > 0 ? and(...base) : undefined);

  const all = Number(counts.all);
  const availableCount = Number(counts.available);
  const total =
    filters.available === undefined
      ? all
      : filters.available
        ? availableCount
        : all - availableCount;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);

  const where = [...base, ...availabilityCondition(filters)];
  const rows =
    total === 0
      ? []
      : await db
          .select(itemWithCategoryColumns)
          .from(items)
          .innerJoin(categories, eq(items.categoryId, categories.id))
          .where(where.length > 0 ? and(...where) : undefined)
          .orderBy(...orderFor(filters))
          .limit(pageSize)
          .offset((current - 1) * pageSize);

  return {
    items: rows,
    total,
    availableTotal: filters.available === false ? 0 : Math.min(availableCount, total),
    page: current,
    pageCount,
    fuzzy: false,
  };
}

async function fuzzyPage(
  filters: ItemFilters,
  page: number,
  pageSize: number,
): Promise<ItemPage | null> {
  const terms = searchTerms(filters.q ?? "").filter(
    (term) => term.length >= FUZZY_MIN_TERM_LENGTH,
  );
  if (terms.length === 0) return null;
  const categoryIds = await categoriesMatching(terms, "fuzzy");

  // Cada palabra debe parecerse a algo del ejemplar; el puntaje es el promedio.
  const termConditions = terms.map((term, index) => {
    // `<%` (word similarity) usa el índice GIN; el umbral se fija en la transacción
    const similar = sql`f_unaccent(lower(${term})) <% ${items.searchText}`;
    const ids = categoryIds[index];
    return ids.length > 0 ? (or(similar, inArray(items.categoryId, ids)) as SQL) : similar;
  });
  const score = sql<number>`(${sql.join(
    terms.map(
      (term) =>
        sql`greatest(word_similarity(f_unaccent(lower(${term})), ${items.searchText}), word_similarity(f_unaccent(lower(${term})), f_unaccent(lower(${categories.name}))))`,
    ),
    sql` + `,
  )}) / ${terms.length}`.mapWith(Number);

  const where = [...facetConditions(filters), ...termConditions, ...availabilityCondition(filters)];

  const candidates = await db.transaction(async (tx) => {
    // Ajustes solo para esta transacción (no afectan otras consultas del pool):
    // - el umbral de `<%`
    // - Postgres no sabe estimar cuántas filas pasan `<%` y suele preferir
    //   recorrer la tabla entera; con 10.000 ejemplares eso tarda ~65 ms contra
    //   ~9 ms usando el índice de trigramas, así que se lo prohibimos aquí.
    await tx.execute(
      sql`select set_config('pg_trgm.word_similarity_threshold', ${String(FUZZY_MIN_SIMILARITY)}, true), set_config('enable_seqscan', 'off', true)`,
    );
    return tx
      .select({ id: items.id, available: items.available, title: items.title, score })
      .from(items)
      .innerJoin(categories, eq(items.categoryId, categories.id))
      .where(and(...where))
      .orderBy(desc(score))
      .limit(FUZZY_MAX_CANDIDATES);
  });
  if (candidates.length === 0) return null;

  const cutoff = Math.max(FUZZY_MIN_SIMILARITY, candidates[0].score - FUZZY_MAX_GAP);
  const kept = candidates
    .filter((candidate) => candidate.score >= cutoff)
    .sort(
      (a, b) =>
        (filters.availableFirst ? Number(b.available) - Number(a.available) : 0) ||
        b.score - a.score ||
        a.title.localeCompare(b.title, "es"),
    );

  const total = kept.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const pageIds = kept
    .slice((current - 1) * pageSize, current * pageSize)
    .map((candidate) => candidate.id);

  const rows = await db
    .select(itemWithCategoryColumns)
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id))
    .where(inArray(items.id, pageIds));
  const byId = new Map(rows.map((row) => [row.id, row]));

  return {
    items: pageIds.map((id) => byId.get(id)).filter((row) => row !== undefined),
    total,
    availableTotal:
      filters.available === false ? 0 : kept.filter((candidate) => candidate.available).length,
    page: current,
    pageCount,
    fuzzy: true,
  };
}

/** Código y fecha de cada ejemplar, para el sitemap. */
export async function listSitemapEntries(): Promise<
  Pick<Item, "locationCode" | "updatedAt">[]
> {
  return cachedQuery("sitemap", () =>
    db
      .select({ locationCode: items.locationCode, updatedAt: items.updatedAt })
      .from(items)
      .orderBy(asc(items.locationCode)),
  );
}

export async function findItemsByIsbn(
  isbn: string,
  excludeId?: number,
): Promise<Pick<Item, "id" | "locationCode" | "title">[]> {
  const conditions = [eq(items.isbn, isbn)];
  if (excludeId) conditions.push(ne(items.id, excludeId));
  return db
    .select({ id: items.id, locationCode: items.locationCode, title: items.title })
    .from(items)
    .where(and(...conditions))
    .orderBy(asc(items.locationCode));
}

export async function getItemByCode(code: string): Promise<ItemWithCategory | null> {
  const rows = await db
    .select(itemWithCategoryColumns)
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id))
    .where(eq(items.locationCode, code.toUpperCase()))
    .limit(1);

  return rows[0] ?? null;
}

export async function getItemById(id: number): Promise<Item | null> {
  const rows = await db.select().from(items).where(eq(items.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function nextLocationCode(type: ItemType): Promise<string> {
  const prefix = type === "libro" ? "L" : "Z";
  const rows = await db
    .select({ code: items.locationCode })
    .from(items)
    .where(eq(items.type, type));

  let max = 0;
  for (const row of rows) {
    const match = row.code.match(new RegExp(`CCVA-${prefix}-(\\d+)`, "i"));
    if (match) {
      max = Math.max(max, Number(match[1]));
    }
  }
  return `CCVA-${prefix}-${String(max + 1).padStart(3, "0")}`;
}

export async function createItem(input: ItemInput): Promise<Item> {
  const locationCode = input.locationCode || (await nextLocationCode(input.type));

  try {
    const [created] = await db
      .insert(items)
      .values({ ...input, locationCode })
      .returning();
    return created;
  } catch (error) {
    if (isUniqueViolation(error)) {
      // Carrera con otro ingreso: reintenta con el siguiente código.
      const retryCode = await nextLocationCode(input.type);
      const [created] = await db
        .insert(items)
        .values({ ...input, locationCode: retryCode })
        .returning();
      return created;
    }
    throw error;
  }
}

export async function updateItem(id: number, input: ItemInput): Promise<Item> {
  const [updated] = await db
    .update(items)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(items.id, id))
    .returning();
  return updated;
}

export async function deleteItem(id: number): Promise<Item | null> {
  const [deleted] = await db.delete(items).where(eq(items.id, id)).returning();
  return deleted ?? null;
}

export async function setItemAvailability(
  id: number,
  available: boolean,
): Promise<Item | null> {
  const [updated] = await db
    .update(items)
    .set({ available, updatedAt: new Date() })
    .where(eq(items.id, id))
    .returning();
  return updated ?? null;
}

export async function listCategories() {
  return cachedQuery("categories", () =>
    db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name)),
  );
}

export async function createCategory(name: string) {
  // al final de la lista
  const [{ maxOrder }] = await db
    .select({ maxOrder: sql<number>`coalesce(max(${categories.sortOrder}), 0)`.mapWith(Number) })
    .from(categories);
  const [created] = await db
    .insert(categories)
    .values({ name, sortOrder: maxOrder + 10 })
    .returning();
  return created;
}

export async function renameCategory(id: number, name: string) {
  const [updated] = await db
    .update(categories)
    .set({ name })
    .where(eq(categories.id, id))
    .returning();
  return updated ?? null;
}

/**
 * Sube o baja una categoría un puesto. Renumera toda la lista (son pocas)
 * porque varias pueden compartir el mismo sortOrder.
 */
export async function moveCategory(id: number, direction: "up" | "down"): Promise<boolean> {
  return db.transaction(async (tx) => {
    const list = await tx
      .select({ id: categories.id })
      .from(categories)
      .orderBy(asc(categories.sortOrder), asc(categories.name));

    const index = list.findIndex((category) => category.id === id);
    const target = direction === "up" ? index - 1 : index + 1;
    if (index === -1 || target < 0 || target >= list.length) return false;

    [list[index], list[target]] = [list[target], list[index]];
    for (const [position, category] of list.entries()) {
      await tx
        .update(categories)
        .set({ sortOrder: (position + 1) * 10 })
        .where(eq(categories.id, category.id));
    }
    return true;
  });
}

export async function deleteCategory(id: number): Promise<{ ok: boolean; message?: string }> {
  const [{ total }] = await db
    .select({ total: count() })
    .from(items)
    .where(eq(items.categoryId, id));

  if (total > 0) {
    return {
      ok: false,
      message: `No se puede eliminar: ${total} ejemplar(es) usan esta categoría.`,
    };
  }
  await db.delete(categories).where(eq(categories.id, id));
  return { ok: true };
}

export type DashboardStats = {
  totalItems: number;
  availableItems: number;
  totalCategories: number;
  visitsLast14Days: number;
};

export async function getDashboardStats(): Promise<DashboardStats> {
  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  const [[total], [available], [cats], [visits14]] = await Promise.all([
    db.select({ total: count() }).from(items),
    db.select({ total: count() }).from(items).where(eq(items.available, true)),
    db.select({ total: count() }).from(categories),
    db.select({ total: count() }).from(visits).where(gte(visits.createdAt, since)),
  ]);

  return {
    totalItems: Number(total.total),
    availableItems: Number(available.total),
    totalCategories: Number(cats.total),
    visitsLast14Days: Number(visits14.total),
  };
}

export async function getRecentItems(limit = 5): Promise<ItemWithCategory[]> {
  return db
    .select(itemWithCategoryColumns)
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id))
    .orderBy(desc(items.createdAt))
    .limit(limit);
}

/** ¿Algún ejemplar usa este archivo de portada? (para no borrarlo si es compartido) */
export async function isCoverInUse(coverPath: string): Promise<boolean> {
  const [row] = await db
    .select({ id: items.id })
    .from(items)
    .where(eq(items.coverPath, coverPath))
    .limit(1);
  return Boolean(row);
}

export async function registerVisit(pathName: string): Promise<void> {
  await db.insert(visits).values({ path: pathName });
}

/** Borra visitas de hace más de 180 días (el panel solo muestra 14). */
export async function purgeOldVisits(): Promise<void> {
  const cutoff = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
  await db.delete(visits).where(lt(visits.createdAt, cutoff));
}
