import "server-only";

import { scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import { and, eq, gt, lte } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";

import { db } from "./db";
import { sessions } from "./schema";
import {
  createSessionToken,
  newSessionId,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  verifySessionToken,
} from "./session";

function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, options, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/**
 * Versión asíncrona: scrypt corre en el threadpool de libuv y no congela el
 * servidor (~70 ms por intento) mientras se verifica una contraseña.
 */
export async function verifyPassword(password: string): Promise<boolean> {
  const stored = process.env.ADMIN_PASSWORD_HASH;
  if (!stored) throw new Error("Falta la variable de entorno ADMIN_PASSWORD_HASH");

  const [scheme, nRaw, rRaw, pRaw, saltHex, hashHex] = stored.split(":");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;

  const N = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");

  const actual = await scryptAsync(password, salt, expected.length, { N, r, p });
  return timingSafeEqual(actual, expected);
}

export async function checkCredentials(user: string, password: string): Promise<boolean> {
  const expectedUser = process.env.ADMIN_USER ?? "admin";
  const userOk =
    user.trim().toLowerCase() === expectedUser.trim().toLowerCase();
  // se verifica la contraseña siempre, para no revelar por tiempo si el usuario existe
  const passwordOk = await verifyPassword(password);
  return userOk && passwordOk;
}

/**
 * Sesión vigente: token con firma válida y fila en `sessions` sin expirar.
 * `cache` evita repetir la consulta dentro de una misma petición.
 */
export const getSession = cache(
  async (): Promise<{ user: string; sessionId: string } | null> => {
    const cookieStore = await cookies();
    const token = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
    if (!token) return null;

    const [row] = await db
      .select({ user: sessions.user })
      .from(sessions)
      .where(and(eq(sessions.id, token.sessionId), gt(sessions.expiresAt, new Date())))
      .limit(1);
    if (!row) return null;

    return { user: row.user, sessionId: token.sessionId };
  },
);

export async function requireSession(): Promise<{ user: string; sessionId: string }> {
  const session = await getSession();
  if (!session) {
    throw new Error("No autorizado");
  }
  return session;
}

export async function createSession(user: string): Promise<void> {
  const sessionId = newSessionId();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  // limpieza de sesiones vencidas, aprovechando el login
  await db.delete(sessions).where(lte(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({ id: sessionId, user, expiresAt });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, createSessionToken(user, SESSION_TTL_SECONDS, sessionId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/** Cierra la sesión actual: la borra de la base y quita la cookie. */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
  if (token) {
    await db.delete(sessions).where(eq(sessions.id, token.sessionId));
  }
  cookieStore.delete(SESSION_COOKIE);
}

/** Cierra todas las sesiones abiertas, en cualquier dispositivo. */
export async function destroyAllSessions(): Promise<void> {
  await db.delete(sessions);
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}
