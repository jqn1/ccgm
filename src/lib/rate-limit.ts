import "server-only";

import { eq, lt, sql } from "drizzle-orm";
import { headers } from "next/headers";

import { db } from "./db";
import { rateLimits } from "./schema";

/**
 * Límite de peticiones con ventana fija, guardado en la tabla rate_limits.
 * Vive en la base (no en memoria) para que funcione igual con una sola VM o
 * con varias instancias serverless a la vez: todas ven el mismo contador.
 */
export class RateLimiter {
  constructor(
    /** prefijo de las claves, para que distintos límites no se mezclen */
    private readonly name: string,
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  private key(key: string): string {
    return `${this.name}:${key}`;
  }

  /** ¿Está bloqueada la clave? No suma intento. Devuelve los segundos que faltan. */
  async blockedFor(key: string): Promise<number> {
    const [row] = await db
      .select({ count: rateLimits.count, resetAt: rateLimits.resetAt })
      .from(rateLimits)
      .where(eq(rateLimits.key, this.key(key)))
      .limit(1);
    const now = Date.now();
    if (!row || row.resetAt.getTime() <= now || row.count < this.limit) return 0;
    return Math.ceil((row.resetAt.getTime() - now) / 1000);
  }

  /** Suma un intento (de forma atómica). Devuelve false si ya se pasó del límite. */
  async hit(key: string): Promise<boolean> {
    const windowSql = sql`now() + ${`${this.windowMs} milliseconds`}::interval`;
    const expired = sql`${rateLimits.resetAt} <= now()`;
    const [row] = await db
      .insert(rateLimits)
      .values({ key: this.key(key), count: 1, resetAt: sql`${windowSql}` as unknown as Date })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
          resetAt: sql`case when ${expired} then ${windowSql} else ${rateLimits.resetAt} end`,
        },
      })
      .returning({ count: rateLimits.count });

    // de vez en cuando, borra contadores vencidos para que la tabla no crezca
    if (Math.random() < 0.01) {
      await db.delete(rateLimits).where(lt(rateLimits.resetAt, sql`now() - interval '1 day'`));
    }

    return row.count <= this.limit;
  }

  async reset(key: string): Promise<void> {
    await db.delete(rateLimits).where(eq(rateLimits.key, this.key(key)));
  }
}

/**
 * IP del cliente. Detrás de Caddy (VM) o de la CDN de Netlify, el primer
 * valor de X-Forwarded-For es la IP real del visitante; Netlify además la
 * envía en x-nf-client-connection-ip.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return h.get("x-nf-client-connection-ip") || forwarded || h.get("x-real-ip") || "local";
}
