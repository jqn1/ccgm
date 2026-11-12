import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/site-url";

/**
 * Rastreadores que recolectan contenido para entrenar o alimentar modelos de
 * IA. No traen visitantes al catálogo y cada visita suya cuenta como petición
 * en Netlify y puede despertar la base. Los que respetan robots.txt se
 * quedan fuera; los buscadores (Google, Bing, DuckDuckGo) siguen entrando.
 */
const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "Bytespider",
  "PerplexityBot",
  "Amazonbot",
  "meta-externalagent",
  "Diffbot",
  "cohere-ai",
  "omgili",
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = await siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // el panel y las APIs no tienen nada que indexar
        disallow: ["/admin", "/api/"],
      },
      { userAgent: AI_CRAWLERS, disallow: "/" },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
