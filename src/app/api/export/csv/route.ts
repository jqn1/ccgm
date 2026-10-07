import { requireSession } from "@/lib/auth";
import { listItems } from "@/lib/items";

function csvEscape(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET() {
  try {
    await requireSession();
  } catch {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  const items = await listItems();
  const headers = [
    "codigo",
    "titulo",
    "autores",
    "tipo",
    "categoria",
    "anio",
    "isbn",
    "disponible",
    "descripcion",
  ];

  const rows = items.map((item) => [
    item.locationCode,
    item.title,
    item.authors,
    item.type,
    item.categoryName,
    item.year ?? "",
    item.isbn ?? "",
    item.available ? "si" : "no",
    item.description ?? "",
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map(csvEscape).join(","))
    .join("\r\n");

  const today = new Date().toISOString().slice(0, 10);

  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="catalogo-ccva-${today}.csv"`,
    },
  });
}
