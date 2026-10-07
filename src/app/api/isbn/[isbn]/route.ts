import { normalizeIsbn } from "@/lib/isbn";
import { lookupIsbn } from "@/lib/isbn-lookup";

type Props = {
  params: Promise<{ isbn: string }>;
};

export async function GET(_request: Request, { params }: Props) {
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
