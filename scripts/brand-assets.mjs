/**
 * Genera los recursos de marca a partir del logo original de Antu Newen
 * (public/brand/antu-newen-original.jpg, fondo blanco):
 *
 *   public/brand/antu-newen.png      logo recortado con fondo transparente (cabecera, panel)
 *   public/brand/icon-192.png        íconos para Android / "agregar a inicio"
 *   public/brand/icon-512.png
 *   src/app/icon.png                 favicon moderno (Next lo enlaza solo)
 *   src/app/apple-icon.png           ícono de iOS
 *   src/app/favicon.ico              favicon clásico (16, 32 y 48 px)
 *   src/app/opengraph-image.png      vista previa al compartir el sitio
 *
 * Solo se recorta, se quita el fondo y se escala: las letras no se tocan.
 * Uso: node scripts/brand-assets.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";

import sharp from "sharp";

const SOURCE = "public/brand/antu-newen-original.jpg";
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

/** Logo sin fondo: lo blanco se vuelve transparente, con bordes suaves. */
async function transparentLogo() {
  const { data, info } = await sharp(SOURCE)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    // qué tan lejos del blanco está el píxel (0 = blanco puro)
    const ink = 255 - Math.min(r, g, b);
    const alpha = Math.min(255, Math.round(ink * 3.2));
    data[i + 3] = alpha;
    if (alpha > 0 && alpha < 255) {
      // borde antialiasado: recupera el color de la tinta sin el blanco mezclado
      const a = alpha / 255;
      data[i] = Math.round(Math.max(0, Math.min(255, (r - 255 * (1 - a)) / a)));
      data[i + 1] = Math.round(Math.max(0, Math.min(255, (g - 255 * (1 - a)) / a)));
      data[i + 2] = Math.round(Math.max(0, Math.min(255, (b - 255 * (1 - a)) / a)));
    }
  }

  return sharp(data, { raw: info }).trim({ threshold: 1 }).png().toBuffer();
}

/** Logo centrado en un lienzo blanco cuadrado (o rectangular), con margen. */
async function onCanvas(logo, width, height, marginRatio) {
  const box = Math.round(Math.min(width, height) * (1 - 2 * marginRatio));
  const fitted = await sharp(logo)
    .resize({ width: Math.round(width * (1 - 2 * marginRatio)), height: box, fit: "inside" })
    .toBuffer();
  return sharp({ create: { width, height, channels: 4, background: WHITE } })
    .composite([{ input: fitted, gravity: "center" }])
    .png();
}

/** ICO con imágenes PNG embebidas (formato soportado por todos los navegadores). */
function buildIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const entries = pngs.map(({ size, data }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4); // planos
    entry.writeUInt16LE(32, 6); // bits por píxel
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

const logo = await transparentLogo();
await mkdir("public/brand", { recursive: true });

await writeFile("public/brand/antu-newen.png", logo);
await (await onCanvas(logo, 192, 192, 0.08)).toFile("public/brand/icon-192.png");
await (await onCanvas(logo, 512, 512, 0.08)).toFile("public/brand/icon-512.png");
await (await onCanvas(logo, 512, 512, 0.06)).toFile("src/app/icon.png");
await (await onCanvas(logo, 180, 180, 0.08)).toFile("src/app/apple-icon.png");
await (await onCanvas(logo, 1200, 630, 0.18)).toFile("src/app/opengraph-image.png");

const icoSizes = [16, 32, 48];
const icoImages = await Promise.all(
  icoSizes.map(async (size) => ({
    size,
    data: await (await onCanvas(logo, size, size, 0.02)).toBuffer(),
  })),
);
await writeFile("src/app/favicon.ico", buildIco(icoImages));

const meta = await sharp(logo).metadata();
console.log(`Logo sin fondo: ${meta.width}×${meta.height}px. Íconos generados.`);
