import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const itemTypeEnum = pgEnum("item_type", ["libro", "fanzine"]);

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const items = pgTable("items", {
  id: serial("id").primaryKey(),
  locationCode: text("location_code").notNull().unique(),
  title: text("title").notNull(),
  authors: text("authors").notNull(),
  type: itemTypeEnum("type").notNull(),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "restrict" }),
  year: integer("year"),
  isbn: text("isbn"),
  coverPath: text("cover_path"),
  description: text("description"),
  available: boolean("available").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  /**
   * Texto de búsqueda precalculado: título, autor, ISBN y código en
   * minúsculas y sin tildes. Lo mantiene Postgres (columna generada) y tiene
   * un índice de trigramas, así que buscar no recorre la tabla completa ni
   * recalcula unaccent fila por fila. f_unaccent: migración 0003.
   */
  searchText: text("search_text").generatedAlwaysAs(
    sql`f_unaccent(lower(title || ' ' || authors || ' ' || coalesce(isbn, '') || ' ' || location_code))`,
  ),
}, (table) => [
  // búsqueda exacta (LIKE '%…%') y por similitud (<%) sobre el texto normalizado
  index("items_search_text_trgm").using("gin", table.searchText.op("gin_trgm_ops")),
  // filtro por categoría (la FK no crea índice) y orden por defecto del catálogo
  index("items_category_id_idx").on(table.categoryId),
  index("items_catalog_order_idx").on(table.available.desc().nullsFirst(), table.title.asc(), table.id.asc()),
]);

export const visits = pgTable("visits", {
  id: serial("id").primaryKey(),
  path: text("path").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Sesiones del panel. La cookie lleva el id firmado; borrar la fila invalida
 * la sesión al instante (cerrar sesión, "cerrar en todos los dispositivos").
 */
export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  user: text("user").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export type Category = typeof categories.$inferSelect;
export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;
