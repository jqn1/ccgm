import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Token de sesión firmado (HMAC-SHA256). Sin dependencias externas.
 * Formato: base64url(payload).firmaHex
 *
 * El payload lleva el id de la sesión guardada en la tabla `sessions`; la
 * firma solo prueba que el token lo emitimos nosotros. Que la sesión siga
 * vigente (no se cerró ni se revocó) lo verifica getSession() en la base.
 *
 * Este módulo es puro (sin next/headers ni base de datos) para poder usarse
 * también desde proxy.ts como chequeo optimista.
 */

export const SESSION_COOKIE = "ccan_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 horas: una jornada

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

export function newSessionId(): string {
  return randomBytes(24).toString("base64url");
}

export function createSessionToken(
  user: string,
  ttlSeconds = SESSION_TTL_SECONDS,
  sessionId = newSessionId(),
): string {
  const payload = Buffer.from(
    JSON.stringify({ sid: sessionId, u: user, exp: Date.now() + ttlSeconds * 1000 }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/**
 * Token de "dispositivo conocido" (ver rememberDevice en auth.ts). Se firma con
 * un prefijo distinto para que no sirva como token de sesión ni al revés.
 */
export const DEVICE_COOKIE = "ccan_device";
export const DEVICE_TTL_SECONDS = 60 * 60 * 24 * 180; // 6 meses

export function createDeviceToken(user: string, ttlSeconds = DEVICE_TTL_SECONDS): string {
  const payload = Buffer.from(
    JSON.stringify({ u: user.trim().toLowerCase(), exp: Date.now() + ttlSeconds * 1000 }),
  ).toString("base64url");
  return `${payload}.${sign(`device.${payload}`)}`;
}

export function verifyDeviceToken(token: string | undefined | null, user: string): boolean {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;

  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(sign(`device.${payload}`), "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return (
      data?.u === user.trim().toLowerCase() &&
      typeof data?.exp === "number" &&
      Date.now() <= data.exp
    );
  } catch {
    return false;
  }
}

export function verifySessionToken(
  token: string | undefined | null,
): { user: string; sessionId: string } | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = sign(payload);
  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (
      typeof data?.u !== "string" ||
      typeof data?.sid !== "string" ||
      typeof data?.exp !== "number"
    ) {
      return null;
    }
    if (Date.now() > data.exp) return null;
    return { user: data.u, sessionId: data.sid };
  } catch {
    return null;
  }
}
