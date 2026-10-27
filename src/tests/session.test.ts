import { describe, expect, it } from "vitest";

import { verifySessionToken } from "@/lib/session";

process.env.SESSION_SECRET = "test-secret";

describe("verifySessionToken", () => {
  it("rechaza tokens vacíos o mal formados", () => {
    expect(verifySessionToken(undefined)).toBeNull();
    expect(verifySessionToken(null)).toBeNull();
    expect(verifySessionToken("")).toBeNull();
    expect(verifySessionToken("no-es-un-token")).toBeNull();
  });

  it("rechaza tokens con firma inválida", async () => {
    const { createSessionToken } = await import("@/lib/session");
    const token = createSessionToken("admin");
    const [payload] = token.split(".");
    expect(verifySessionToken(`${payload}.firmafalsa`)).toBeNull();
  });

  it("rechaza tokens expirados", async () => {
    const { createSessionToken } = await import("@/lib/session");
    const token = createSessionToken("admin", -10);
    expect(verifySessionToken(token)).toBeNull();
  });

  it("acepta un token válido y devuelve el id de sesión", async () => {
    const { createSessionToken } = await import("@/lib/session");
    const token = createSessionToken("admin", 60, "sesion-123");
    expect(verifySessionToken(token)).toEqual({
      user: "admin",
      sessionId: "sesion-123",
    });
  });

  it("rechaza tokens del formato antiguo sin id de sesión", async () => {
    const { createHmac } = await import("node:crypto");
    const payload = Buffer.from(
      JSON.stringify({ u: "admin", exp: Date.now() + 60_000 }),
    ).toString("base64url");
    const signature = createHmac("sha256", "test-secret").update(payload).digest("hex");
    expect(verifySessionToken(`${payload}.${signature}`)).toBeNull();
  });
});

describe("verifyDeviceToken", () => {
  it("acepta el token del mismo usuario, sin importar mayúsculas ni espacios", async () => {
    const { createDeviceToken, verifyDeviceToken } = await import("@/lib/session");
    const token = createDeviceToken("Admin");
    expect(verifyDeviceToken(token, "admin")).toBe(true);
    expect(verifyDeviceToken(token, " ADMIN ")).toBe(true);
  });

  it("rechaza otro usuario, firma falsa, token vencido o ausente", async () => {
    const { createDeviceToken, verifyDeviceToken } = await import("@/lib/session");
    const token = createDeviceToken("admin");
    const [payload] = token.split(".");
    expect(verifyDeviceToken(token, "otro")).toBe(false);
    expect(verifyDeviceToken(`${payload}.firmafalsa`, "admin")).toBe(false);
    expect(verifyDeviceToken(createDeviceToken("admin", -10), "admin")).toBe(false);
    expect(verifyDeviceToken(undefined, "admin")).toBe(false);
  });

  it("no se puede intercambiar con un token de sesión", async () => {
    const { createDeviceToken, createSessionToken, verifyDeviceToken } = await import(
      "@/lib/session"
    );
    expect(verifyDeviceToken(createSessionToken("admin"), "admin")).toBe(false);
    expect(verifySessionToken(createDeviceToken("admin"))).toBeNull();
  });
});
