import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const { RateLimiter } = await import("@/lib/rate-limit");

describe("RateLimiter", () => {
  it("permite hasta el límite y bloquea después", () => {
    const limiter = new RateLimiter(3, 60_000);
    const now = 1_000;
    expect(limiter.hit("ip", now)).toBe(true);
    expect(limiter.hit("ip", now)).toBe(true);
    expect(limiter.hit("ip", now)).toBe(true);
    expect(limiter.blockedFor("ip", now)).toBe(60);
    expect(limiter.hit("ip", now)).toBe(false);
  });

  it("separa las claves", () => {
    const limiter = new RateLimiter(1, 60_000);
    expect(limiter.hit("a", 0)).toBe(true);
    expect(limiter.hit("b", 0)).toBe(true);
    expect(limiter.hit("a", 0)).toBe(false);
  });

  it("se libera al terminar la ventana y con reset", () => {
    const limiter = new RateLimiter(1, 1_000);
    limiter.hit("ip", 0);
    expect(limiter.blockedFor("ip", 500)).toBe(1);
    expect(limiter.blockedFor("ip", 1_000)).toBe(0);
    expect(limiter.hit("ip", 1_000)).toBe(true);
    limiter.reset("ip");
    expect(limiter.blockedFor("ip", 1_000)).toBe(0);
  });
});
