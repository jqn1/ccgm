import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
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
};

export default nextConfig;
