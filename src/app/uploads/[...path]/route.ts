import { coverContentType, getCover } from "@/lib/cover-store";

type Props = {
  params: Promise<{ path: string[] }>;
};

// Los nombres de portada llevan fecha y azar: nunca cambian de contenido.
const IMMUTABLE = "public, max-age=31536000, immutable";

export async function GET(_request: Request, { params }: Props) {
  const { path: parts } = await params;

  if (parts.length !== 1 || !/^[\w.-]+$/.test(parts[0]) || !coverContentType(parts[0])) {
    return new Response("No encontrado", { status: 404 });
  }

  const cover = await getCover(parts[0]);
  if (!cover) {
    return new Response("No encontrado", { status: 404 });
  }

  return new Response(new Uint8Array(cover.data), {
    headers: {
      "Content-Type": cover.contentType,
      "Cache-Control": IMMUTABLE,
      // En Netlify, la CDN guarda la portada y no vuelve a pedirla a la
      // función ni a la base (el resto de los hostings ignora esta cabecera).
      "Netlify-CDN-Cache-Control": `${IMMUTABLE}, durable`,
    },
  });
}
