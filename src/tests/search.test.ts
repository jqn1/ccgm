import { describe, expect, it } from "vitest";

import { searchTerms } from "@/lib/search";

describe("searchTerms", () => {
  it("separa por espacios y puntuación, sin términos vacíos", () => {
    expect(searchTerms("  Pablo   NERUDA, ")).toEqual(["Pablo", "NERUDA"]);
    expect(searchTerms("¿Cien años de soledad?")).toEqual(["Cien", "años", "de", "soledad"]);
    expect(searchTerms("")).toEqual([]);
    expect(searchTerms("   ")).toEqual([]);
  });

  it("conserva tildes y mayúsculas (las resuelve la base con unaccent/ILIKE)", () => {
    expect(searchTerms("Poesía")).toEqual(["Poesía"]);
  });

  it("quita los guiones de un ISBN pero no de un código de ubicación", () => {
    expect(searchTerms("978-956-12-3456-7")).toEqual(["9789561234567"]);
    expect(searchTerms("0-306-40615-X")).toEqual(["030640615X"]);
    expect(searchTerms("CCVA-L-001")).toEqual(["CCVA-L-001"]);
  });

  it("limita la cantidad de términos", () => {
    expect(searchTerms("a b c d e f g h i j")).toHaveLength(8);
  });
});
