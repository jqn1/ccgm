import "server-only";

import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { eq } from "drizzle-orm";

import { db } from "./db";
import { coverStorage } from "./runtime";
import { covers } from "./schema";

/**
 * Lectura y escritura de los archivos de portada, en disco o en la base
 * según coverStorage() (ver runtime.ts). Los nombres ya vienen validados
 * (COVER_NAME_PATTERN o la ruta /uploads), pero se normalizan igual.
 */

const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

export function coverContentType(name: string): string | null {
  return CONTENT_TYPES[path.extname(name).toLowerCase()] ?? null;
}

export function uploadsDir(): string {
  return path.resolve(
    /* turbopackIgnore: true */ process.cwd(),
    process.env.UPLOAD_DIR ?? "./data/uploads",
  );
}

export async function putCover(name: string, data: Buffer): Promise<void> {
  const safeName = path.basename(name);
  const contentType = coverContentType(safeName) ?? "application/octet-stream";

  if (coverStorage() === "db") {
    await db
      .insert(covers)
      .values({ name: safeName, data, contentType })
      .onConflictDoUpdate({ target: covers.name, set: { data, contentType } });
    return;
  }

  const dir = uploadsDir();
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(/* turbopackIgnore: true */ dir, safeName), data);
}

export async function getCover(
  name: string,
): Promise<{ data: Buffer; contentType: string } | null> {
  const safeName = path.basename(name);

  if (coverStorage() === "db") {
    const [row] = await db
      .select({ data: covers.data, contentType: covers.contentType })
      .from(covers)
      .where(eq(covers.name, safeName))
      .limit(1);
    return row ?? null;
  }

  const contentType = coverContentType(safeName);
  if (!contentType) return null;
  try {
    const data = await readFile(path.join(/* turbopackIgnore: true */ uploadsDir(), safeName));
    return { data, contentType };
  } catch {
    return null;
  }
}

export async function removeCover(name: string): Promise<void> {
  const safeName = path.basename(name);

  if (coverStorage() === "db") {
    await db.delete(covers).where(eq(covers.name, safeName));
    return;
  }

  try {
    await unlink(path.join(/* turbopackIgnore: true */ uploadsDir(), safeName));
  } catch {
    // si no existe, no pasa nada
  }
}
