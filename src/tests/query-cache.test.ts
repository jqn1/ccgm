import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { cachedQuery, invalidateCatalogCache } = await import("@/lib/query-cache");

describe("cachedQuery", () => {
  beforeEach(() => invalidateCatalogCache());

  it("reutiliza el resultado y comparte la consulta en curso", async () => {
    const load = vi.fn(async () => 42);
    const [a, b] = await Promise.all([cachedQuery("k", load), cachedQuery("k", load)]);
    expect(a).toBe(42);
    expect(b).toBe(42);
    expect(await cachedQuery("k", load)).toBe(42);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("vuelve a consultar después de invalidar", async () => {
    let value = 1;
    const load = vi.fn(async () => value);
    expect(await cachedQuery("k", load)).toBe(1);
    value = 2;
    invalidateCatalogCache();
    expect(await cachedQuery("k", load)).toBe(2);
  });

  it("no guarda errores", async () => {
    const failing = vi.fn(async () => {
      throw new Error("base caída");
    });
    await expect(cachedQuery("k", failing)).rejects.toThrow("base caída");
    await Promise.resolve(); // deja correr el catch que limpia la entrada
    expect(await cachedQuery("k", async () => "ok")).toBe("ok");
  });
});
