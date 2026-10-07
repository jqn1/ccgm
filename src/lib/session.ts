import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Token de sesión firmado (HMAC-SHA256). Sin dependencias externas.
 * Formato: base64url(payload).firmaHex
 *
 * Este módulo es puro (sin next/headers) para poder usarse también
 * desde proxy.ts (runtime Node).
 */

export const SESSION_COOKIE = "ccva_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 días

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("Falta la variable de entorno SESSION_SECRET");
  }
  return secret;
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("hex");
}

export function createSessionToken(
  user: string,
  ttlSeconds = SESSION_TTL_SECONDS,
): string {
  const payload = Buffer.from(
    JSON.stringify({ u: user, exp: Date.now() + ttlSeconds * 1000 }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(
  token: string | undefined | null,
): { user: string } | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = sign(payload);
  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data?.u !== "string" || typeof data?.exp !== "number") {
      return null;
    }
    if (Date.now() > data.exp) return null;
    return { user: data.u };
  } catch {
    return null;
  }
}
