import { sql } from "drizzle-orm";

import { db } from "@/lib/db";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Chequeo de salud para Docker (HEALTHCHECK) y monitores externos
 * (UptimeRobot, etc.).
 *
 * - `/api/health`: solo confirma que la app responde. No toca la base: un
 *   monitor que llama cada pocos minutos mantendría despierta la base de Neon
 *   (se suspende tras 5 min sin uso) y agotaría su cupo gratuito.
 * - `/api/health?db=1`: además consulta la base (para revisiones puntuales).
 */
export async function GET(request: Request) {
  if (new URL(request.url).searchParams.get("db") !== "1") {
    return Response.json({ ok: true }, { headers: NO_STORE });
  }

  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, db: true }, { headers: NO_STORE });
  } catch {
    return Response.json(
      { ok: false, error: "Sin conexión a la base de datos" },
      { status: 503, headers: NO_STORE },
    );
  }
}
