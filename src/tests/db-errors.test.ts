import { describe, expect, it } from "vitest";

import { isUniqueViolation } from "@/lib/db-errors";

describe("isUniqueViolation", () => {
  it("detecta el 23505 envuelto por Drizzle (error.cause.code)", () => {
    const pgError = Object.assign(new Error("duplicate key"), { code: "23505" });
    const drizzleError = Object.assign(new Error("Failed query"), { cause: pgError });
    expect(isUniqueViolation(drizzleError)).toBe(true);
  });

  it("detecta el 23505 directo del driver", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
  });

  it("no confunde otros errores con un nombre repetido", () => {
    const timeout = Object.assign(new Error("Failed query"), {
      cause: Object.assign(new Error("timeout"), { code: "57014" }),
    });
    expect(isUniqueViolation(timeout)).toBe(false);
    expect(isUniqueViolation(new Error("ECONNREFUSED"))).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
    expect(isUniqueViolation("23505")).toBe(false);
  });
});
