import { sql } from "drizzle-orm";

import { db } from "@/lib/db";

/**
 * Chequeo de salud para Docker (HEALTHCHECK) y monitores externos
 * (UptimeRobot, etc.): responde 200 solo si la app y la base están vivas.
 */
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json(
      { ok: false, error: "Sin conexión a la base de datos" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
