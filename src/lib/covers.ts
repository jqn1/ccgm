import "server-only";

import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

// Cada portada se procesa una sola vez: la caché de libvips no sirve y ocupa
// RAM. Un hilo basta (la VM tiene una fracción de CPU) y acota la memoria
// si suben varias fotos a la vez.
sharp.cache(false);
sharp.concurrency(1);

const MAX_DOWNLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_REDIRECTS = 3;

/**
 * Dominios desde los que se descargan portadas automáticas (las fuentes de
 * isbn-lookup.ts y sus CDN). Cualquier otra URL se rechaza: evita que el
 * servidor sirva de puente hacia la red interna o el servicio de metadatos
 * de la nube (SSRF).
 */
const ALLOWED_COVER_HOSTS = [
  "books.google.com",
  "books.googleusercontent.com",
  "googleapis.com",
  "openlibrary.org",
  "archive.org",
  "buscalibre.cl",
  "buscalibre.com",
];

export function isAllowedCoverUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (url.username || url.password || (url.port && url.port !== "443" && url.port !== "80")) {
    return false;
  }
  const host = url.hostname.toLowerCase();
  return ALLOWED_COVER_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

export function uploadsDir(): string {
  return path.resolve(
    /* turbopackIgnore: true */ process.cwd(),
    process.env.UPLOAD_DIR ?? "./data/uploads",
  );
}

async function ensureUploadsDir(): Promise<string> {
  const dir = uploadsDir();
  await mkdir(dir, { recursive: true });
  return dir;
}

async function processImage(input: Buffer): Promise<Buffer> {
  return sharp(input)
    .rotate() // respeta la orientación EXIF de fotos de celular
    .resize(720, 1080, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer();
}

async function saveBuffer(input: Buffer): Promise<string> {
  const dir = await ensureUploadsDir();
  const name = `cover-${Date.now()}-${randomBytes(4).toString("hex")}.webp`;
  await writeFile(
    path.join(/* turbopackIgnore: true */ dir, name),
    await processImage(input),
  );
  return name;
}

export async function saveUploadedCover(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  return saveBuffer(buffer);
}

/** Sigue redirecciones a mano para validar cada salto contra la lista permitida. */
async function fetchAllowed(url: string, signal: AbortSignal): Promise<Response | null> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedCoverUrl(current)) return null;
    const res = await fetch(current, { redirect: "manual", signal });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) return null;
      current = new URL(location, current).toString();
      continue;
    }
    return res;
  }
  return null;
}

/** Lee el cuerpo cortando apenas pasa el máximo (no confía en Content-Length). */
async function readLimited(res: Response, max: number): Promise<Buffer | null> {
  if (!res.body) return null;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function downloadAndSaveCover(url: string): Promise<string | null> {
  try {
    const res = await fetchAllowed(url, AbortSignal.timeout(12000));
    if (!res?.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) return null;

    const length = Number(res.headers.get("content-length") ?? 0);
    if (length > MAX_DOWNLOAD_BYTES) return null;

    const buffer = await readLimited(res, MAX_DOWNLOAD_BYTES);
    if (!buffer) return null;

    return await saveBuffer(buffer);
  } catch {
    return null;
  }
}

export async function deleteCoverFile(coverPath: string | null): Promise<void> {
  if (!coverPath) return;
  const safeName = path.basename(coverPath);
  try {
    await unlink(path.join(/* turbopackIgnore: true */ uploadsDir(), safeName));
  } catch {
    // si no existe, no pasa nada
  }
}
