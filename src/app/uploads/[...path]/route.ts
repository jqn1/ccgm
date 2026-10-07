import { readFile } from "node:fs/promises";
import path from "node:path";

import { uploadsDir } from "@/lib/covers";

type Props = {
  params: Promise<{ path: string[] }>;
};

const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

export async function GET(_request: Request, { params }: Props) {
  const { path: parts } = await params;

  if (parts.length !== 1 || !/^[\w.-]+$/.test(parts[0])) {
    return new Response("No encontrado", { status: 404 });
  }

  const fileName = parts[0];
  const ext = path.extname(fileName).toLowerCase();
  const contentType = CONTENT_TYPES[ext];
  if (!contentType) {
    return new Response("No encontrado", { status: 404 });
  }

  try {
    const file = await readFile(
      path.join(/* turbopackIgnore: true */ uploadsDir(), fileName),
    );
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("No encontrado", { status: 404 });
  }
}
