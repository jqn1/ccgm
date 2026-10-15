import "server-only";

import { headers } from "next/headers";

/**
 * Límite de peticiones en memoria (ventana fija). Suficiente para una sola
 * instancia de la app, que es como se despliega (docker-compose.prod.yml).
 * Si algún día hay varias réplicas, habría que moverlo a la base de datos.
 */
type Bucket = { count: number; resetAt: number };

const MAX_KEYS = 10_000;

export class RateLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  private bucket(key: string, now: number): Bucket {
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      if (this.buckets.size >= MAX_KEYS) this.prune(now);
      bucket = { count: 0, resetAt: now + this.windowMs };
      this.buckets.set(key, bucket);
    }
    return bucket;
  }

  private prune(now: number) {
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
    // si todas siguen vigentes (ataque con muchas IPs), descarta las más antiguas
    while (this.buckets.size >= MAX_KEYS) {
      const oldest = this.buckets.keys().next().value;
      if (oldest === undefined) break;
      this.buckets.delete(oldest);
    }
  }

  /** ¿Está bloqueada la clave? No suma intento. Devuelve los segundos que faltan. */
  blockedFor(key: string, now = Date.now()): number {
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now || bucket.count < this.limit) return 0;
    return Math.ceil((bucket.resetAt - now) / 1000);
  }

  /** Suma un intento. Devuelve false si ya se pasó del límite. */
  hit(key: string, now = Date.now()): boolean {
    const bucket = this.bucket(key, now);
    bucket.count += 1;
    return bucket.count <= this.limit;
  }

  reset(key: string) {
    this.buckets.delete(key);
  }
}

/**
 * IP del cliente. En producción Caddy es el único que habla con la app y
 * reemplaza X-Forwarded-For con la IP real, así que el primer valor es fiable.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip") || "local";
}
