import { randomBytes, scryptSync } from "node:crypto";

import { describe, expect, it } from "vitest";

import { parsePasswordHash, verifyPasswordHash } from "@/lib/password";

// mismo formato que scripts/hash-password.ts (N bajo para que la prueba sea rápida)
function makeHash(password: string, N = 1024): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64, { N, r: 8, p: 1 });
  return `scrypt:${N}:8:1:${salt.toString("hex")}:${hash.toString("hex")}`;
}

describe("verifyPasswordHash", () => {
  it("acepta la contraseña correcta y rechaza las demás", async () => {
    const stored = makeHash("correcta");
    expect(await verifyPasswordHash("correcta", stored)).toBe(true);
    expect(await verifyPasswordHash("incorrecta", stored)).toBe(false);
  });

  it("no acepta cualquier contraseña con el valor de ejemplo de .env.example", async () => {
    const placeholder = "scrypt:16384:8:1:<salt-hex>:<hash-hex>";
    await expect(verifyPasswordHash("lo-que-sea", placeholder)).rejects.toThrow();
  });

  it("no acepta un hash vacío, truncado o con parámetros fuera de rango", async () => {
    const valid = makeHash("correcta");
    const [, , , , salt, hash] = valid.split(":");
    const malformed = [
      `scrypt:1024:8:1:${salt}:`,
      `scrypt:1024:8:1:${salt}:${hash.slice(0, 2)}`,
      `scrypt:1024:8:1::${hash}`,
      `scrypt:1000:8:1:${salt}:${hash}`,
      `scrypt:1024:0:1:${salt}:${hash}`,
      `bcrypt:1024:8:1:${salt}:${hash}`,
    ];
    for (const stored of malformed) {
      expect(parsePasswordHash(stored)).toBeNull();
      await expect(verifyPasswordHash("lo-que-sea", stored)).rejects.toThrow();
    }
  });
});
