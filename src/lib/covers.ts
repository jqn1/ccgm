import "server-only";

import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const MAX_DOWNLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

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

export async function downloadAndSaveCover(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) return null;

    const length = Number(res.headers.get("content-length") ?? 0);
    if (length > MAX_DOWNLOAD_BYTES) return null;

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength > MAX_DOWNLOAD_BYTES) return null;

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
