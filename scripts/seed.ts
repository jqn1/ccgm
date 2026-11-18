import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import sharp from "sharp";

import { categories, covers, items, visits } from "../src/lib/schema";

if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

const reset = process.argv.includes("--reset");
const skipRealCovers = process.argv.includes("--no-covers");
const connectionString =
  process.env.DATABASE_URL ?? "postgres://ccan:ccan@localhost:5432/ccan";
const uploadsDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "./data/uploads");
// Igual que la app (src/lib/runtime.ts): "db" guarda las portadas en la tabla
// covers (Netlify y otros hostings sin disco); por defecto, en data/uploads.
const coverStorage = process.env.COVER_STORAGE === "db" ? "db" : "fs";
let coverDb: ReturnType<typeof drizzle> | null = null;

async function saveCover(name: string, data: Buffer): Promise<void> {
  if (coverStorage === "db") {
    if (!coverDb) throw new Error("La base no está lista para guardar portadas");
    await coverDb
      .insert(covers)
      .values({ name, data, contentType: "image/webp" })
      .onConflictDoUpdate({ target: covers.name, set: { data, contentType: "image/webp" } });
    return;
  }
  await writeFile(path.join(uploadsDir, name), data);
}

// Categorías iniciales acordadas con el centro cultural. Se pueden crear,
// renombrar, reordenar y eliminar desde el panel (Categorías).
const CATEGORY_NAMES = [
  "Infancias",
  "Poesía",
  "Narrativa",
  "Historia",
  "Medio Ambiente",
  "Pueblos ancestrales",
  "Afrodescendientes",
  "LGBTQ+",
  "Feminismos",
  "Fanzinoteca",
];

type SeedItem = {
  title: string;
  authors: string;
  category: string;
  year?: number;
  type: "libro" | "fanzine";
};

// 50 libros y 25 fanzines (2 libros por cada fanzine), repartidos entre las
// 10 categorías para que todos los filtros del catálogo tengan ejemplares.
const BOOKS: SeedItem[] = [
  // Narrativa (10)
  { title: "Cien años de soledad", authors: "García Márquez, Gabriel", category: "Narrativa", year: 1967, type: "libro" },
  { title: "Rayuela", authors: "Cortázar, Julio", category: "Narrativa", year: 1963, type: "libro" },
  { title: "Pedro Páramo", authors: "Rulfo, Juan", category: "Narrativa", year: 1955, type: "libro" },
  { title: "Ficciones", authors: "Borges, Jorge Luis", category: "Narrativa", year: 1944, type: "libro" },
  { title: "El túnel", authors: "Sábato, Ernesto", category: "Narrativa", year: 1948, type: "libro" },
  { title: "La tregua", authors: "Benedetti, Mario", category: "Narrativa", year: 1960, type: "libro" },
  { title: "Aura", authors: "Fuentes, Carlos", category: "Narrativa", year: 1962, type: "libro" },
  { title: "La ciudad y los perros", authors: "Vargas Llosa, Mario", category: "Narrativa", year: 1963, type: "libro" },
  { title: "El obsceno pájaro de la noche", authors: "Donoso, José", category: "Narrativa", year: 1970, type: "libro" },
  { title: "1984", authors: "Orwell, George", category: "Narrativa", year: 1949, type: "libro" },
  // Poesía (8)
  { title: "Veinte poemas de amor y una canción desesperada", authors: "Neruda, Pablo", category: "Poesía", year: 1924, type: "libro" },
  { title: "Canto general", authors: "Neruda, Pablo", category: "Poesía", year: 1950, type: "libro" },
  { title: "Altazor", authors: "Huidobro, Vicente", category: "Poesía", year: 1931, type: "libro" },
  { title: "Desolación", authors: "Mistral, Gabriela", category: "Poesía", year: 1922, type: "libro" },
  { title: "Poema de Chile", authors: "Mistral, Gabriela", category: "Poesía", year: 1967, type: "libro" },
  { title: "Árbol de Diana", authors: "Pizarnik, Alejandra", category: "Poesía", year: 1962, type: "libro" },
  { title: "Martín Fierro", authors: "Hernández, José", category: "Poesía", year: 1872, type: "libro" },
  { title: "Libertad bajo palabra", authors: "Paz, Octavio", category: "Poesía", year: 1949, type: "libro" },
  // Infancias (5)
  { title: "El Principito", authors: "Saint-Exupéry, Antoine de", category: "Infancias", year: 1943, type: "libro" },
  { title: "La historia sin fin", authors: "Ende, Michael", category: "Infancias", year: 1979, type: "libro" },
  { title: "Papelucho", authors: "Paz, Marcela", category: "Infancias", year: 1947, type: "libro" },
  { title: "Cuentos de la selva", authors: "Quiroga, Horacio", category: "Infancias", year: 1918, type: "libro" },
  { title: "Ternura", authors: "Mistral, Gabriela", category: "Infancias", year: 1924, type: "libro" },
  // Historia (5)
  { title: "Facundo", authors: "Sarmiento, Domingo Faustino", category: "Historia", year: 1845, type: "libro" },
  { title: "Nuestra América", authors: "Martí, José", category: "Historia", year: 1891, type: "libro" },
  { title: "El laberinto de la soledad", authors: "Paz, Octavio", category: "Historia", year: 1950, type: "libro" },
  { title: "Las venas abiertas de América Latina", authors: "Galeano, Eduardo", category: "Historia", year: 1971, type: "libro" },
  { title: "Memoria del fuego", authors: "Galeano, Eduardo", category: "Historia", year: 1982, type: "libro" },
  // Medio Ambiente (4)
  { title: "Primavera silenciosa", authors: "Carson, Rachel", category: "Medio Ambiente", year: 1962, type: "libro" },
  { title: "Un viejo que leía novelas de amor", authors: "Sepúlveda, Luis", category: "Medio Ambiente", year: 1989, type: "libro" },
  { title: "Historia de una gaviota y del gato que le enseñó a volar", authors: "Sepúlveda, Luis", category: "Medio Ambiente", year: 1996, type: "libro" },
  { title: "Walden", authors: "Thoreau, Henry David", category: "Medio Ambiente", year: 1854, type: "libro" },
  // Pueblos ancestrales (5)
  { title: "Los ríos profundos", authors: "Arguedas, José María", category: "Pueblos ancestrales", year: 1958, type: "libro" },
  { title: "Hombres de maíz", authors: "Asturias, Miguel Ángel", category: "Pueblos ancestrales", year: 1949, type: "libro" },
  { title: "Popol Vuh", authors: "Anónimo", category: "Pueblos ancestrales", type: "libro" },
  { title: "La Araucana", authors: "Ercilla, Alonso de", category: "Pueblos ancestrales", year: 1569, type: "libro" },
  { title: "Me llamo Rigoberta Menchú y así me nació la conciencia", authors: "Burgos, Elizabeth; Menchú, Rigoberta", category: "Pueblos ancestrales", year: 1983, type: "libro" },
  // Afrodescendientes (4)
  { title: "El reino de este mundo", authors: "Carpentier, Alejo", category: "Afrodescendientes", year: 1949, type: "libro" },
  { title: "Biografía de un cimarrón", authors: "Barnet, Miguel", category: "Afrodescendientes", year: 1966, type: "libro" },
  { title: "Changó, el gran putas", authors: "Zapata Olivella, Manuel", category: "Afrodescendientes", year: 1983, type: "libro" },
  { title: "Sóngoro cosongo", authors: "Guillén, Nicolás", category: "Afrodescendientes", year: 1931, type: "libro" },
  // LGBTQ+ (4)
  { title: "Paradiso", authors: "Lezama Lima, José", category: "LGBTQ+", year: 1966, type: "libro" },
  { title: "Tengo miedo torero", authors: "Lemebel, Pedro", category: "LGBTQ+", year: 2001, type: "libro" },
  { title: "El beso de la mujer araña", authors: "Puig, Manuel", category: "LGBTQ+", year: 1976, type: "libro" },
  { title: "Antes que anochezca", authors: "Arenas, Reinaldo", category: "LGBTQ+", year: 1992, type: "libro" },
  // Feminismos (5)
  { title: "La amortajada", authors: "Bombal, María Luisa", category: "Feminismos", year: 1938, type: "libro" },
  { title: "La casa de los espíritus", authors: "Allende, Isabel", category: "Feminismos", year: 1982, type: "libro" },
  { title: "Un cuarto propio", authors: "Woolf, Virginia", category: "Feminismos", year: 1929, type: "libro" },
  { title: "El segundo sexo", authors: "Beauvoir, Simone de", category: "Feminismos", year: 1949, type: "libro" },
  { title: "Balún Canán", authors: "Castellanos, Rosario", category: "Feminismos", year: 1957, type: "libro" },
];

const FANZINES: SeedItem[] = [
  // Fanzinoteca (10)
  { title: "Fanzine Lunar", authors: "Colectivo Lunar", category: "Fanzinoteca", year: 2023, type: "fanzine" },
  { title: "Trazo Suelto #4", authors: "Taller de Grabado CCAN", category: "Fanzinoteca", year: 2024, type: "fanzine" },
  { title: "La Grieta", authors: "Colectivo La Grieta", category: "Fanzinoteca", year: 2023, type: "fanzine" },
  { title: "Zine Sonoro", authors: "Radio Comunitaria", category: "Fanzinoteca", year: 2024, type: "fanzine" },
  { title: "Cómic de Bolsillo #2", authors: "Taller de Cómic", category: "Fanzinoteca", year: 2024, type: "fanzine" },
  { title: "Ruido Blanco", authors: "Colectivo Ruido", category: "Fanzinoteca", year: 2023, type: "fanzine" },
  { title: "Dibujos de Domingo", authors: "Ilustradorxs CCAN", category: "Fanzinoteca", year: 2023, type: "fanzine" },
  { title: "El Ojo de la Cerradura", authors: "Colectivo Ojo", category: "Fanzinoteca", year: 2023, type: "fanzine" },
  { title: "Páginas Sueltas", authors: "Taller de Encuadernación", category: "Fanzinoteca", year: 2024, type: "fanzine" },
  { title: "Microrrelatos de Micro", authors: "Colectivo Micro", category: "Fanzinoteca", year: 2023, type: "fanzine" },
  // Medio Ambiente (3)
  { title: "Cuaderno de Campo", authors: "Agrupación Cerro", category: "Medio Ambiente", year: 2021, type: "fanzine" },
  { title: "Fanzine Fungi", authors: "Colectivo Fungi", category: "Medio Ambiente", year: 2023, type: "fanzine" },
  { title: "Cartas al Mar", authors: "Colectivo Costero", category: "Medio Ambiente", year: 2021, type: "fanzine" },
  // Infancias (3)
  { title: "La Bicicleta Roja", authors: "Taller Literario Infantil", category: "Infancias", year: 2024, type: "fanzine" },
  { title: "La Luciérnaga", authors: "Colectivo Luciérnaga", category: "Infancias", year: 2023, type: "fanzine" },
  { title: "Zine Escolar", authors: "Escuela Villa Alemana", category: "Infancias", year: 2024, type: "fanzine" },
  // Historia (2)
  { title: "Memorias del Puente", authors: "Agrupación Puente", category: "Historia", year: 2022, type: "fanzine" },
  { title: "Historias del Barrio", authors: "Vecinas y Vecinos", category: "Historia", year: 2023, type: "fanzine" },
  // Feminismos (2)
  { title: "Zine Feminista", authors: "Colectiva Amapola", category: "Feminismos", year: 2024, type: "fanzine" },
  { title: "Cuerpas en Resistencia", authors: "Colectiva Lila", category: "Feminismos", year: 2024, type: "fanzine" },
  // LGBTQ+ (2)
  { title: "Disidencias", authors: "Colectivo Arcoíris", category: "LGBTQ+", year: 2023, type: "fanzine" },
  { title: "Orgullo de Barrio", authors: "Colectiva Diversa", category: "LGBTQ+", year: 2024, type: "fanzine" },
  // Pueblos ancestrales (1)
  { title: "Mapudungun para Todxs", authors: "Taller de Mapudungun", category: "Pueblos ancestrales", year: 2023, type: "fanzine" },
  // Afrodescendientes (1)
  { title: "Raíces Afro", authors: "Colectivo Afrochileno", category: "Afrodescendientes", year: 2024, type: "fanzine" },
  // Poesía (1)
  { title: "Versos de Bolsillo", authors: "Colectivo Versos", category: "Poesía", year: 2022, type: "fanzine" },
];

const PALETTES: [string, string][] = [
  ["#7c2d12", "#ea580c"],
  ["#134e4a", "#14b8a6"],
  ["#3b0764", "#a855f7"],
  ["#1e3a8a", "#3b82f6"],
  ["#713f12", "#eab308"],
  ["#831843", "#ec4899"],
  ["#14532d", "#22c55e"],
  ["#0f172a", "#64748b"],
  ["#4c1d95", "#8b5cf6"],
  ["#7f1d1d", "#ef4444"],
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapTitle(title: string, maxChars = 18, maxLines = 5): string[] {
  const words = title.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
    if (lines.length === maxLines) break;
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, maxChars - 1)}…`;
  }
  return lines;
}

function coverSvg(item: SeedItem, index: number): string {
  const [from, to] = PALETTES[index % PALETTES.length];
  const lines = wrapTitle(item.title);
  const titleSpans = lines
    .map(
      (line, i) =>
        `<tspan x="60" dy="${i === 0 ? 0 : 64}">${escapeXml(line)}</tspan>`,
    )
    .join("");
  const badge = item.type === "fanzine" ? "FANZINE" : "LIBRO";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${from}"/>
      <stop offset="1" stop-color="${to}"/>
    </linearGradient>
  </defs>
  <rect width="600" height="900" fill="url(#g)"/>
  <rect x="30" y="30" width="540" height="840" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
  <text x="60" y="90" font-family="Helvetica, Arial, sans-serif" font-size="24" letter-spacing="6" fill="rgba(255,255,255,0.85)">BIBLIOTECA CCAN</text>
  <text x="60" y="130" font-family="Helvetica, Arial, sans-serif" font-size="20" letter-spacing="4" fill="rgba(255,255,255,0.6)">${badge}</text>
  <text x="60" y="330" font-family="Georgia, 'Times New Roman', serif" font-size="54" font-weight="bold" fill="#ffffff">${titleSpans}</text>
  <text x="60" y="780" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="rgba(255,255,255,0.9)">${escapeXml(item.authors)}</text>
  <text x="60" y="830" font-family="Helvetica, Arial, sans-serif" font-size="22" fill="rgba(255,255,255,0.65)">${item.year ?? ""}</text>
</svg>`;
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Busca una portada real del libro en Open Library y la guarda procesada.
 * Devuelve true si encontró y guardó una portada.
 */
async function searchOpenLibraryDocs(
  query: string,
): Promise<{ cover_i?: number; title?: string }[]> {
  const url =
    `https://openlibrary.org/search.json?${query}` +
    "&limit=8&fields=cover_i,title";
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data?.docs) ? data.docs : [];
}

async function downloadCover(coverId: number, coverName: string): Promise<boolean> {
  for (const size of ["L", "M"]) {
    try {
      const res = await fetch(
        `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg?default=false`,
        { signal: AbortSignal.timeout(15_000) },
      );
      if (!res.ok) continue;
      const contentType = res.headers.get("content-type") ?? "";
      if (!contentType.startsWith("image/")) continue;

      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.byteLength < 2_000 || buffer.byteLength > 10 * 1024 * 1024) {
        continue;
      }

      await sharp(buffer)
        .rotate()
        .resize(720, 1080, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 86 })
        .toBuffer()
        .then((data) => saveCover(coverName, data));
      return true;
    } catch {
      // probamos con el siguiente tamaño
    }
  }
  return false;
}

async function fetchRealCover(item: SeedItem, coverName: string): Promise<boolean> {
  const author = item.authors.split(",")[0]?.trim() ?? "";
  const wanted = normalizeText(item.title);
  const keyword = wanted.split(" ").find((word) => word.length > 3) ?? wanted;

  const queries = [
    `title=${encodeURIComponent(item.title)}&author=${encodeURIComponent(author)}&language=spa`,
    `title=${encodeURIComponent(item.title)}&author=${encodeURIComponent(author)}`,
    `title=${encodeURIComponent(item.title)}`,
  ];

  for (const query of queries) {
    try {
      const docs = await searchOpenLibraryDocs(query);
      const match = docs.find(
        (doc) =>
          doc.cover_i &&
          typeof doc.title === "string" &&
          normalizeText(doc.title).includes(keyword),
      );
      if (match?.cover_i && (await downloadCover(match.cover_i, coverName))) {
        return true;
      }
    } catch {
      // intentamos con la siguiente consulta
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return false;
}

async function main() {
  const client = postgres(connectionString, { max: 1 });
  const db = drizzle(client);
  coverDb = db;

  if (coverStorage === "fs") await mkdir(uploadsDir, { recursive: true });

  if (reset) {
    // los ejemplares se borran antes: la FK impide borrar categorías en uso
    await db.delete(items);
    await db.delete(visits);
    await db.delete(categories);
    if (coverStorage === "db") await db.delete(covers);
    console.log("Datos anteriores eliminados (--reset).");
  }

  for (const [index, name] of CATEGORY_NAMES.entries()) {
    await db
      .insert(categories)
      .values({ name, sortOrder: index })
      .onConflictDoNothing({ target: categories.name });
  }

  const existing = await db.select({ id: items.id }).from(items).limit(1);
  if (existing.length > 0 && !reset) {
    console.log("Ya hay ejemplares cargados; no se siembran de nuevo (usa --reset).");
  } else {
    const allCategories = await db.select().from(categories);
    const byName = new Map(allCategories.map((c) => [c.name, c.id]));

    const all = [...BOOKS, ...FANZINES];
    let bookCount = 0;
    let zineCount = 0;
    let realCovers = 0;

    for (const [index, item] of all.entries()) {
      const categoryId = byName.get(item.category);
      if (!categoryId) throw new Error(`Categoría no encontrada: ${item.category}`);

      const coverName = `seed-${String(index + 1).padStart(3, "0")}.webp`;

      let hasRealCover = false;
      if (item.type === "libro" && !skipRealCovers) {
        hasRealCover = await fetchRealCover(item, coverName);
        if (hasRealCover) realCovers++;
        await new Promise((resolve) => setTimeout(resolve, 150));
      }

      if (!hasRealCover) {
        await saveCover(
          coverName,
          await sharp(Buffer.from(coverSvg(item, index))).webp({ quality: 86 }).toBuffer(),
        );
      }

      const locationCode =
        item.type === "libro"
          ? `CCAN-L-${String(++bookCount).padStart(3, "0")}`
          : `CCAN-Z-${String(++zineCount).padStart(3, "0")}`;

      await db.insert(items).values({
        locationCode,
        title: item.title,
        authors: item.authors,
        type: item.type,
        categoryId,
        year: item.year,
        coverPath: coverName,
        description: `${item.title}, de ${item.authors}. Disponible para lectura presencial en la biblioteca del Centro Cultural Antu Newen.`,
        available: index % 6 !== 0,
      });
    }

    console.log(
      `Seed listo: ${bookCount} libros y ${zineCount} fanzines (${all.length} ejemplares).`,
    );
    console.log(
      `Portadas reales de Open Library: ${realCovers}; generadas: ${all.length - realCovers}.`,
    );
  }

  await client.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
