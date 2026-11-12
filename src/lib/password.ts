import { scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

/**
 * Verificación de la contraseña de administración contra ADMIN_PASSWORD_HASH.
 * Módulo puro (sin next/headers ni base de datos) para poder probarlo aislado.
 *
 * Formato (el que genera scripts/hash-password.ts):
 *   scrypt:<N>:<r>:<p>:<sal hex, ≥16 bytes>:<hash hex, 64 bytes>
 *
 * Un valor mal formado (por ejemplo el de .env.production.example, que dice
 * "<salt-hex>:<hash-hex>") lanza un error en vez de devolver true o false:
 * así nunca se compara contra un hash vacío o truncado, que aceptaría
 * cualquier contraseña.
 */

const HASH_PATTERN = /^scrypt:(\d{1,8}):(\d{1,3}):(\d{1,3}):((?:[0-9a-f]{2}){16,64}):((?:[0-9a-f]{2}){64})$/i;
const KEY_LENGTH = 64;

export type PasswordHash = {
  N: number;
  r: number;
  p: number;
  salt: Buffer;
  hash: Buffer;
};

/** Devuelve null si el valor no es un hash scrypt válido y con parámetros razonables. */
export function parsePasswordHash(stored: string): PasswordHash | null {
  const match = HASH_PATTERN.exec(stored.trim());
  if (!match) return null;
  const [, nRaw, rRaw, pRaw, saltHex, hashHex] = match;
  const N = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);
  // N potencia de 2 entre 2^10 y 2^20; r y p acotados para no agotar memoria
  const nOk = N >= 1024 && N <= 1 << 20 && (N & (N - 1)) === 0;
  if (!nOk || r < 1 || r > 32 || p < 1 || p > 16) return null;
  return { N, r, p, salt: Buffer.from(saltHex, "hex"), hash: Buffer.from(hashHex, "hex") };
}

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
export async function verifyPasswordHash(password: string, stored: string): Promise<boolean> {
  const parsed = parsePasswordHash(stored);
  if (!parsed) {
    throw new Error(
      "ADMIN_PASSWORD_HASH no tiene un formato válido; genéralo con scripts/hash-password.ts",
    );
  }
  const { N, r, p, salt, hash } = parsed;
  const actual = await scryptAsync(password, salt, KEY_LENGTH, {
    N,
    r,
    p,
    maxmem: 256 * N * r + 1024 * 1024,
  });
  return timingSafeEqual(actual, hash);
}
