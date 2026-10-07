import "server-only";

import { and, asc, count, desc, eq, gte, ilike, or, type SQL } from "drizzle-orm";

import { db } from "./db";
import type { ItemType } from "./constants";
import type { Item } from "./schema";
import { categories, items, visits } from "./schema";

export type ItemWithCategory = Item & { categoryName: string };

export type ItemFilters = {
  q?: string;
  type?: ItemType;
  categoryId?: number;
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

export async function listItems(filters: ItemFilters = {}): Promise<ItemWithCategory[]> {
  const conditions: SQL[] = [];

  if (filters.q) {
    const pattern = `%${escapeLike(filters.q)}%`;
    const search = or(
      ilike(items.title, pattern),
      ilike(items.authors, pattern),
      ilike(categories.name, pattern),
      ilike(items.isbn, pattern),
    );
    if (search) conditions.push(search);
  }
  if (filters.type) {
    conditions.push(eq(items.type, filters.type));
  }
  if (filters.categoryId) {
    conditions.push(eq(items.categoryId, filters.categoryId));
  }

  const query = db
    .select({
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
    })
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id))
    .orderBy(asc(items.title));

  return conditions.length > 0 ? query.where(and(...conditions)) : query;
}

export async function getItemByCode(code: string): Promise<ItemWithCategory | null> {
  const rows = await db
    .select({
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
    })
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

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "23505"
  );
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
  const [created] = await db
    .insert(categories)
    .values({ name, sortOrder: 100 })
    .returning();
  return created;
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
    .select({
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
    })
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id))
    .orderBy(desc(items.createdAt))
    .limit(limit);
}

export async function registerVisit(pathName: string): Promise<void> {
  await db.insert(visits).values({ path: pathName });
}
