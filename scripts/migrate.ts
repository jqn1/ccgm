/**
 * Aplica las migraciones de drizzle/ sin drizzle-kit.
 *
 * En producción se empaqueta en un solo archivo (pnpm migrate:bundle →
 * dist/migrate.mjs) que viaja dentro de la imagen de la app, así la VM no
 * tiene que instalar dependencias ni compilar nada para migrar.
 *
 * Usa la misma tabla de control que `drizzle-kit migrate`
 * (drizzle.__drizzle_migrations), así que ambos caminos son intercambiables.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Falta la variable de entorno DATABASE_URL");
  process.exit(1);
}

const client = postgres(url, { max: 1, onnotice: () => {} });

try {
  await migrate(drizzle(client), {
    migrationsFolder: process.env.MIGRATIONS_DIR ?? "./drizzle",
  });
  console.log("Migraciones aplicadas.");
} catch (error) {
  console.error("Error al aplicar migraciones:", error);
  process.exitCode = 1;
} finally {
  await client.end();
}
