import { describe, expect, it, vi } from "vitest";

import { COVER_NAME_PATTERN } from "@/lib/constants";

vi.mock("server-only", () => ({}));
vi.mock("sharp", () => ({
  default: Object.assign(vi.fn(), { cache: vi.fn(), concurrency: vi.fn() }),
}));

const { isAllowedCoverUrl } = await import("@/lib/covers");

describe("isAllowedCoverUrl", () => {
  it("acepta las fuentes de portadas conocidas", () => {
    expect(
      isAllowedCoverUrl("https://books.google.com/books/content?id=abc&zoom=2"),
    ).toBe(true);
    expect(isAllowedCoverUrl("https://covers.openlibrary.org/b/id/1-L.jpg")).toBe(true);
    expect(isAllowedCoverUrl("https://ia800100.us.archive.org/x/cover.jpg")).toBe(true);
    expect(isAllowedCoverUrl("https://images.buscalibre.com/foto.jpg")).toBe(true);
  });

  it("rechaza la red interna y la metadata de la nube (SSRF)", () => {
    expect(isAllowedCoverUrl("http://169.254.169.254/opc/v2/instance/")).toBe(false);
    expect(isAllowedCoverUrl("http://localhost:3000/uploads/x.webp")).toBe(false);
    expect(isAllowedCoverUrl("http://db:5432/")).toBe(false);
  });

  it("rechaza dominios que solo se parecen", () => {
    expect(isAllowedCoverUrl("https://openlibrary.org.evil.com/x.jpg")).toBe(false);
    expect(isAllowedCoverUrl("https://evilopenlibrary.org/x.jpg")).toBe(false);
    expect(isAllowedCoverUrl("https://user:pass@openlibrary.org/x.jpg")).toBe(false);
    expect(isAllowedCoverUrl("https://openlibrary.org:8080/x.jpg")).toBe(false);
    expect(isAllowedCoverUrl("file:///etc/passwd")).toBe(false);
    expect(isAllowedCoverUrl("no es una url")).toBe(false);
  });
});

describe("COVER_NAME_PATTERN", () => {
  it("acepta solo nombres generados por la app", () => {
    expect(COVER_NAME_PATTERN.test("cover-1792067997537-6f3f5932.webp")).toBe(true);
    expect(COVER_NAME_PATTERN.test("seed-001.webp")).toBe(true);
    expect(COVER_NAME_PATTERN.test("../.env")).toBe(false);
    expect(COVER_NAME_PATTERN.test("cover-1-6f3f5932.webp.png")).toBe(false);
    expect(COVER_NAME_PATTERN.test("otro.webp")).toBe(false);
  });
});
