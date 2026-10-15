import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  lt,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

import { db } from "./db";
import { isUniqueViolation } from "./db-errors";
import { searchTerms } from "./search";
import type { ItemSort, ItemType } from "./constants";
import type { Item } from "./schema";
import { categories, items, visits } from "./schema";

export type ItemWithCategory = Item & { categoryName: string };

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

function unaccentIlike(column: AnyPgColumn, pattern: string): SQL {
  return sql`unaccent(${column}) ilike unaccent(${pattern})`;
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

/** Filtros sin el de disponibilidad (para contar disponibles aparte). */
function baseConditions(filters: ItemFilters): SQL[] {
  const conditions: SQL[] = [];

  // Cada palabra debe aparecer en algún campo, sin importar tildes ni
  // mayúsculas: "poesia" encuentra "Poesía" (extensión unaccent, migración 0002).
  for (const term of searchTerms(filters.q ?? "")) {
    const pattern = `%${escapeLike(term)}%`;
    const search = or(
      unaccentIlike(items.title, pattern),
      unaccentIlike(items.authors, pattern),
      unaccentIlike(categories.name, pattern),
      ilike(items.isbn, pattern),
      ilike(items.locationCode, pattern),
    );
    if (search) conditions.push(search);
  }
  if (filters.type) {
    conditions.push(eq(items.type, filters.type));
  }
  if (filters.categoryId) {
    conditions.push(eq(items.categoryId, filters.categoryId));
  }
  return conditions;
}

function allConditions(filters: ItemFilters): SQL | undefined {
  const conditions = baseConditions(filters);
  if (filters.available !== undefined) {
    conditions.push(eq(items.available, filters.available));
  }
  return conditions.length > 0 ? and(...conditions) : undefined;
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
  return db
    .select(itemWithCategoryColumns)
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id))
    .where(allConditions(filters))
    .orderBy(...orderFor(filters));
}

/** Una página de resultados más los totales, para catálogo y panel. */
export async function listItemsPage(
  filters: ItemFilters,
  page: number,
  pageSize: number,
): Promise<ItemPage> {
  const base = baseConditions(filters);
  const where = allConditions(filters);

  const [[totals], [filtered]] = await Promise.all([
    db
      .select({
        availableTotal: sql<number>`count(*) filter (where ${items.available})`.mapWith(Number),
      })
      .from(items)
      .innerJoin(categories, eq(items.categoryId, categories.id))
      .where(base.length > 0 ? and(...base) : undefined),
    db
      .select({ total: count() })
      .from(items)
      .innerJoin(categories, eq(items.categoryId, categories.id))
      .where(where),
  ]);

  const total = Number(filtered.total);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);

  const rows = await db
    .select(itemWithCategoryColumns)
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id))
    .where(where)
    .orderBy(...orderFor(filters))
    .limit(pageSize)
    .offset((current - 1) * pageSize);

  return {
    items: rows,
    total,
    availableTotal:
      filters.available === false ? 0 : Math.min(totals.availableTotal, total),
    page: current,
    pageCount,
  };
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
  return db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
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
