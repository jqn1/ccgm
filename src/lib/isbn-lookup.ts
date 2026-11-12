import "server-only";

import { normalizeIsbn } from "./isbn";

export type IsbnLookupResult = {
  isbn: string;
  title: string;
  authors: string[];
  year?: number;
  description?: string;
  coverUrl?: string;
  source: "google" | "openlibrary" | "buscalibre";
};

type CacheEntry = { value: IsbnLookupResult | null; expires: number };
const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60 * 60 * 1000;
// tope de entradas: la VM tiene poca RAM y cada ISBN distinto suma una
const CACHE_MAX_ENTRIES = 500;

function remember(isbn: string, value: IsbnLookupResult | null) {
  cache.delete(isbn);
  if (cache.size >= CACHE_MAX_ENTRIES) {
    // Map conserva el orden de inserción: la primera es la más antigua
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(isbn, { value, expires: Date.now() + CACHE_TTL_MS });
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function parseYear(value: string | undefined): number | undefined {
  const match = value?.match(/\d{4}/);
  if (!match) return undefined;
  const year = Number(match[0]);
  return year >= 1000 && year <= 2100 ? year : undefined;
}

async function lookupGoogleBooks(
  isbn: string,
): Promise<IsbnLookupResult | null> {
  const url = `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&maxResults=1&printType=books`;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) return null;

  const data = await res.json();
  const info = data?.items?.[0]?.volumeInfo;
  if (!info?.title) return null;

  let coverUrl: string | undefined = info.imageLinks?.thumbnail;
  if (coverUrl) {
    coverUrl = coverUrl
      .replace(/^http:\/\//, "https://")
      .replace(/&edge=curl/g, "")
      .replace(/zoom=\d/, "zoom=2");
  }

  return {
    isbn,
    title: info.title as string,
    authors: Array.isArray(info.authors) ? (info.authors as string[]) : [],
    year: parseYear(typeof info.publishedDate === "string" ? info.publishedDate : undefined),
    description:
      typeof info.description === "string" ? stripHtml(info.description) : undefined,
    coverUrl,
    source: "google",
  };
}

async function fetchJson(url: string): Promise<unknown | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function openLibraryCoverUrl(isbn: string): Promise<string | undefined> {
  const url = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;
  try {
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(6000),
    });
    const type = res.headers.get("content-type") ?? "";
    if (res.ok && type.startsWith("image/")) return url;
  } catch {
    // sin portada
  }
  return undefined;
}

async function openLibraryDescription(isbn: string): Promise<string | undefined> {
  const edition = (await fetchJson(`https://openlibrary.org/isbn/${isbn}.json`)) as {
    description?: string | { value?: string };
    works?: { key?: string }[];
  } | null;
  if (!edition) return undefined;

  const direct =
    typeof edition.description === "string"
      ? edition.description
      : edition.description?.value;
  if (direct) return direct;

  const workKey = edition.works?.[0]?.key;
  if (typeof workKey === "string" && workKey.startsWith("/works/")) {
    const work = (await fetchJson(`https://openlibrary.org${workKey}.json`)) as {
      description?: string | { value?: string };
    } | null;
    const desc =
      typeof work?.description === "string"
        ? work.description
        : work?.description?.value;
    if (desc) return desc;
  }
  return undefined;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isBookJsonLd(value: unknown): boolean {
  const record = asRecord(value);
  if (!record) return false;
  const type = record["@type"];
  return type === "Book" || (Array.isArray(type) && type.includes("Book"));
}

function jsonLdAuthors(author: unknown): string[] {
  const list = Array.isArray(author) ? author : author ? [author] : [];
  return list
    .map((entry) =>
      typeof entry === "string" ? entry : asRecord(entry)?.name,
    )
    .filter((name): name is string => typeof name === "string" && Boolean(name.trim()))
    .map((name) => name.trim());
}

function jsonLdImage(image: unknown): string | undefined {
  if (typeof image === "string" && /^https?:\/\//.test(image)) return image;
  if (Array.isArray(image) && typeof image[0] === "string") return image[0];
  const url = asRecord(image)?.url;
  return typeof url === "string" && /^https?:\/\//.test(url) ? url : undefined;
}

async function lookupBuscalibre(
  isbn: string,
): Promise<IsbnLookupResult | null> {
  const url = `https://www.buscalibre.cl/libros/search/?q=${encodeURIComponent(isbn)}`;
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(8000),
    headers: {
      Accept: "text/html,application/xhtml+xml",
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
    },
  });
  if (!res.ok) return null;

  const html = await res.text();
  const blocks = [
    ...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi,
    ),
  ];

  for (const block of blocks) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(block[1] ?? "");
    } catch {
      continue;
    }
    const candidates = Array.isArray(parsed) ? parsed : [parsed];
    const book = candidates.find(isBookJsonLd);
    if (!book) continue;
    const record = asRecord(book);
    if (!record) continue;
    const title = typeof record.name === "string" ? record.name.trim() : "";
    if (!title) continue;

    const description =
      typeof record.description === "string"
        ? stripHtml(record.description)
        : undefined;

    return {
      isbn,
      title,
      authors: jsonLdAuthors(record.author),
      description: description || undefined,
      coverUrl: jsonLdImage(record.image),
      source: "buscalibre",
    };
  }

  return null;
}

async function lookupOpenLibrary(
  isbn: string,
): Promise<IsbnLookupResult | null> {
  const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) return null;

  const data = await res.json();
  const book = data?.[`ISBN:${isbn}`];
  if (!book?.title) return null;

  const authors = Array.isArray(book.authors)
    ? (book.authors as { name?: string }[])
        .map((a) => a.name)
        .filter((n): n is string => Boolean(n))
    : [];

  return {
    isbn,
    title: book.title as string,
    authors,
    year: parseYear(typeof book.publish_date === "string" ? book.publish_date : undefined),
    coverUrl:
      book.cover?.large ?? book.cover?.medium ?? book.cover?.small ?? undefined,
    source: "openlibrary",
  };
}

/**
 * Google Books → Open Library → Buscalibre. Devuelve null si no es ISBN o no hay datos.
 */
export async function lookupIsbn(rawIsbn: string): Promise<IsbnLookupResult | null> {
  const isbn = normalizeIsbn(rawIsbn);
  if (!isbn) return null;

  const cached = cache.get(isbn);
  if (cached && cached.expires > Date.now()) return cached.value;

  let result: IsbnLookupResult | null = null;

  try {
    result = await lookupGoogleBooks(isbn);
  } catch {
    result = null;
  }

  if (!result || !result.coverUrl || !result.description) {
    try {
      const fallback = await lookupOpenLibrary(isbn);
      if (fallback) {
        result = {
          ...(result ?? fallback),
          title: result?.title ?? fallback.title,
          authors:
            result && result.authors.length > 0 ? result.authors : fallback.authors,
          year: result?.year ?? fallback.year,
          description: result?.description,
          coverUrl: result?.coverUrl ?? fallback.coverUrl,
          source: result?.source ?? fallback.source,
        };
      }
    } catch {
      // best-effort: nos quedamos con lo que haya devuelto Google Books
    }
  }

  if (!result) {
    try {
      result = await lookupBuscalibre(isbn);
    } catch {
      result = null;
    }
  }

  if (result && !result.coverUrl) {
    const cover = await openLibraryCoverUrl(isbn);
    if (cover) result = { ...result, coverUrl: cover };
  }

  if (result && !result.description) {
    const description = await openLibraryDescription(isbn);
    if (description) result = { ...result, description };
  }

  remember(isbn, result);
  return result;
}
