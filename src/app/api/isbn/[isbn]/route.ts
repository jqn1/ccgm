import { requireSession } from "@/lib/auth";
import { normalizeIsbn } from "@/lib/isbn";
import { lookupIsbn } from "@/lib/isbn-lookup";
import { clientIp, RateLimiter } from "@/lib/rate-limit";

type Props = {
  params: Promise<{ isbn: string }>;
};

// Solo el equipo usa el autocompletado: evita que terceros agoten la cuota
// de Google Books. Con sesión, igual se limita por si una pestaña se desboca.
const lookupsByIp = new RateLimiter("isbn", 60, 60 * 1000);

export async function GET(_request: Request, { params }: Props) {
  try {
    await requireSession();
  } catch {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  if (!(await lookupsByIp.hit(await clientIp()))) {
    return Response.json(
      { error: "Demasiadas búsquedas seguidas. Espera un minuto." },
      { status: 429 },
    );
  }

  const { isbn: raw } = await params;
  const normalized = normalizeIsbn(decodeURIComponent(raw));

  if (!normalized) {
    return Response.json(
      { error: "El ISBN no es válido (revisa el dígito verificador)." },
      { status: 400 },
    );
  }

  const result = await lookupIsbn(normalized);
  if (!result) {
    return Response.json(
      {
        error:
          "No encontramos datos para ese ISBN. Puedes completar los campos a mano.",
      },
      { status: 404 },
    );
  }

  return Response.json(result);
}
