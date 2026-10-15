-- Búsqueda por similitud (tolera faltas de ortografía: "garsia" → "García").
-- pg_trgm, como unaccent, es una extensión "trusted": no requiere superusuario.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
-- unaccent() no es IMMUTABLE (depende del diccionario configurado), así que no
-- sirve en columnas generadas ni índices. Este envoltorio fija el diccionario
-- y sí puede declararse IMMUTABLE (patrón recomendado en la doc de Postgres).
CREATE OR REPLACE FUNCTION f_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "search_text" text GENERATED ALWAYS AS (f_unaccent(lower(title || ' ' || authors || ' ' || coalesce(isbn, '') || ' ' || location_code))) STORED;--> statement-breakpoint
CREATE INDEX "items_search_text_trgm" ON "items" USING gin ("search_text" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "items_category_id_idx" ON "items" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "items_catalog_order_idx" ON "items" USING btree ("available" DESC NULLS FIRST,"title","id");