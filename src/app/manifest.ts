import type { MetadataRoute } from "next";

import { SITE } from "@/lib/constants";

/**
 * Manifiesto web: nombre e íconos que usan Android y otros navegadores al
 * "agregar a la pantalla de inicio". Los íconos los genera
 * scripts/brand-assets.mjs a partir del logo de Antu Newen.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.name,
    short_name: SITE.shortName,
    description: SITE.description,
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
