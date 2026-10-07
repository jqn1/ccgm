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

  it("acepta un token válido", async () => {
    const { createSessionToken } = await import("@/lib/session");
    const token = createSessionToken("admin");
    expect(verifySessionToken(token)).toEqual({ user: "admin" });
  });
});
