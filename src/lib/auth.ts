import "server-only";

import { and, eq, gt, lte } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";

import { db } from "./db";
import { verifyPasswordHash } from "./password";
import { sessions } from "./schema";
import {
  createDeviceToken,
  createSessionToken,
  DEVICE_COOKIE,
  DEVICE_TTL_SECONDS,
  newSessionId,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  verifyDeviceToken,
  verifySessionToken,
} from "./session";

export async function verifyPassword(password: string): Promise<boolean> {
  const stored = process.env.ADMIN_PASSWORD_HASH;
  if (!stored) throw new Error("Falta la variable de entorno ADMIN_PASSWORD_HASH");
  return verifyPasswordHash(password, stored);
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

/**
 * Cookie de "dispositivo conocido": se entrega tras un login correcto y
 * exime a ese navegador del tope de intentos por usuario. Así un atacante que
 * agota ese tope con contraseñas falsas no deja afuera al administrador.
 */
export async function rememberDevice(user: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(DEVICE_COOKIE, createDeviceToken(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: DEVICE_TTL_SECONDS,
  });
}

export async function isKnownDevice(user: string): Promise<boolean> {
  const cookieStore = await cookies();
  return verifyDeviceToken(cookieStore.get(DEVICE_COOKIE)?.value, user);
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
