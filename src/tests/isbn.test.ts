import { describe, expect, it } from "vitest";

import {
  cleanIsbn,
  formatIsbn,
  isbn10To13,
  isValidIsbn,
  isValidIsbn10,
  isValidIsbn13,
  normalizeIsbn,
} from "@/lib/isbn";

describe("cleanIsbn", () => {
  it("quita guiones, espacios y pasa a mayúsculas", () => {
    expect(cleanIsbn("978-030-747-4728")).toBe("9780307474728");
    expect(cleanIsbn(" 84-376-0494-x ")).toBe("843760494X");
  });
});

describe("isValidIsbn10", () => {
  it("acepta un ISBN-10 válido", () => {
    expect(isValidIsbn10("0306406152")).toBe(true);
    expect(isValidIsbn10("843760494X")).toBe(true);
  });

  it("rechaza dígitos verificadores incorrectos", () => {
    expect(isValidIsbn10("0306406153")).toBe(false);
    expect(isValidIsbn10("123456789")).toBe(false);
  });
});

describe("isValidIsbn13", () => {
  it("acepta un ISBN-13 válido", () => {
    expect(isValidIsbn13("9780307474728")).toBe(true);
    expect(isValidIsbn13("9788437604947")).toBe(true);
  });

  it("rechaza checksum incorrecto", () => {
    expect(isValidIsbn13("9780307474729")).toBe(false);
    expect(isValidIsbn13("978030747472")).toBe(false);
  });
});

describe("isbn10To13", () => {
  it("convierte correctamente", () => {
    expect(isbn10To13("0306406152")).toBe("9780306406157");
    expect(isbn10To13("843760494X")).toBe("9788437604947");
  });
});

describe("normalizeIsbn", () => {
  it("normaliza ISBN-10 a ISBN-13", () => {
    expect(normalizeIsbn("0-306-40615-2")).toBe("9780306406157");
    expect(normalizeIsbn("843760494X")).toBe("9788437604947");
  });

  it("mantiene un ISBN-13 válido", () => {
    expect(normalizeIsbn("978-030-747-4728")).toBe("9780307474728");
  });

  it("rechaza códigos EAN-13 que no son de libros", () => {
    // EAN-13 válido pero sin prefijo 978/979 (ej. código de producto)
    expect(normalizeIsbn("4006381333931")).toBeNull();
  });

  it("rechaza valores inválidos", () => {
    expect(normalizeIsbn("hola")).toBeNull();
    expect(normalizeIsbn("123")).toBeNull();
    expect(normalizeIsbn("")).toBeNull();
  });
});

describe("isValidIsbn", () => {
  it("responde para ambos formatos", () => {
    expect(isValidIsbn("0306406152")).toBe(true);
    expect(isValidIsbn("9780307474728")).toBe(true);
    expect(isValidIsbn("9780307474729")).toBe(false);
  });
});

describe("formatIsbn", () => {
  it("agrupa los dígitos para mostrar", () => {
    expect(formatIsbn("9780307474728")).toBe("978-030-747-472-8");
  });

  it("devuelve la entrada si no es ISBN-13", () => {
    expect(formatIsbn("123")).toBe("123");
  });
});
