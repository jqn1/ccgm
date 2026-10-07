import { requireSession } from "@/lib/auth";
import { listItems } from "@/lib/items";

export async function GET() {
  try {
    await requireSession();
  } catch {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  const items = await listItems();
  const today = new Date().toISOString().slice(0, 10);

  return Response.json(
    {
      exportedAt: new Date().toISOString(),
      total: items.length,
      items,
    },
    {
      headers: {
        "Content-Disposition": `attachment; filename="catalogo-ccva-${today}.json"`,
      },
    },
  );
}
