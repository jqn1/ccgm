import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/lib/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Las migraciones van por la conexión directa (sin pooler) cuando existe:
    // es lo que recomienda Neon para cambios de esquema.
    url:
      process.env.DATABASE_URL_UNPOOLED ??
      process.env.NETLIFY_DATABASE_URL_UNPOOLED ??
      process.env.DATABASE_URL ??
      process.env.NETLIFY_DATABASE_URL ??
      "postgres://ccan:ccan@localhost:5432/ccan",
  },
});
