import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Netlify define NETLIFY=true al compilar. Ahí no hay disco persistente y
// corren varias instancias: portadas en la base y caché en memoria apagada
// (ver src/lib/runtime.ts). SERVERLESS=1 fuerza lo mismo en otro hosting.
const serverless = process.env.NETLIFY === "true" || process.env.SERVERLESS === "1";

/**
 * CSP sin nonces (todas las páginas son dinámicas, pero así no hay que tocar
 * el layout). 'wasm-unsafe-eval' lo necesita el lector de códigos (ZXing-WASM)
 * y 'unsafe-eval' solo se usa en desarrollo (React lo pide para depurar).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // la cámara solo se usa en el panel para escanear códigos de barras
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  ...(isDev
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

// 5 minutos frescas; hasta 1 hora más se puede servir la copia anterior
// mientras se renueva. "durable" la comparte entre todos los nodos de la CDN.
const PUBLIC_CDN_CACHE = "public, max-age=300, stale-while-revalidate=3600, durable";

const nextConfig: NextConfig = {
  // standalone es para la imagen Docker; Netlify usa su propio adaptador
  output: serverless ? undefined : "standalone",
  env: {
    CCAN_SERVERLESS: serverless ? "1" : "0",
  },
  poweredByHeader: false,
  // En producción comprime Caddy (Caddyfile); que Node lo haga también solo
  // gasta CPU de la VM. En desarrollo no importa.
  compress: false,
  serverExternalPackages: ["postgres", "sharp"],
  experimental: {
    // Las portadas se reducen en el navegador antes de subirlas, pero si eso
    // falla (p. ej. HEIC en Android) llega la foto original del celular.
    // Margen sobre los 12 MB que acepta uploadCoverAction.
    serverActions: {
      bodySizeLimit: "13mb",
    },
    proxyClientMaxBodySize: "13mb",
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // el panel nunca debe aparecer en buscadores (además del robots.txt)
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      // Caché en la CDN de Netlify para las páginas públicas: la mayoría de
      // las visitas se responde sin ejecutar funciones ni despertar la base.
      // Un cambio hecho en el panel tarda hasta 5 minutos en verse aquí (luego
      // se sirve la copia vieja una vez mientras se renueva en segundo plano).
      // Fuera de Netlify estas cabeceras se ignoran.
      ...["/", "/libro/:code", "/sitemap.xml", "/robots.txt"].map((source) => ({
        source,
        headers: [{ key: "Netlify-CDN-Cache-Control", value: PUBLIC_CDN_CACHE }],
      })),
      // Indispensable en el catálogo: por defecto la CDN de Netlify arma la
      // clave de caché sin los parámetros, y /?pagina=3 o /?q=neruda devolvían
      // la copia guardada de "/" (la paginación y la búsqueda no funcionaban).
      // Solo los parámetros que usa el catálogo (src/lib/catalog-params.ts),
      // para que enlaces con utm_… u otros no multipliquen las copias.
      {
        source: "/",
        headers: [{ key: "Netlify-Vary", value: "query=q|type|category|disponible|orden|pagina" }],
      },
    ];
  },
};

export default nextConfig;
