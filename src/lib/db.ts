import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { SERVERLESS } from "./runtime";
import * as schema from "./schema";

// NETLIFY_DATABASE_URL la define la integración "Netlify DB" (Neon) si se usa
const connectionString =
  process.env.DATABASE_URL ??
  process.env.NETLIFY_DATABASE_URL ??
  "postgres://ccan:ccan@localhost:5432/ccan";

const globalForDb = globalThis as unknown as {
  pgClient?: ReturnType<typeof postgres>;
};

// En serverless cada instancia atiende de a una petición: con 1 o 2
// conexiones basta, y se cierran pronto para no agotar el pool de Neon.
const client =
  globalForDb.pgClient ??
  postgres(
    connectionString,
    SERVERLESS ? { max: 2, idle_timeout: 20, connect_timeout: 10 } : { max: 10 },
  );

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgClient = client;
}

export const db = drizzle(client, { schema });
