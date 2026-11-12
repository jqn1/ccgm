/**
 * Reduce una foto en el navegador antes de subirla. Las fotos de celular
 * pesan 2–6 MB; el servidor igual las deja en 720×1080 WebP, así que no tiene
 * sentido enviar más resolución que eso por una red móvil.
 *
 * Si el navegador no puede decodificar la imagen (p. ej. HEIC fuera de
 * Safari) devuelve el archivo original y sharp se encarga en el servidor.
 */
const MAX_SIDE = 1600;
const QUALITY = 0.88;

export async function shrinkImage(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function") return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }

  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;

    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", {
      type: "image/jpeg",
    });
  } finally {
    bitmap.close();
  }
}
