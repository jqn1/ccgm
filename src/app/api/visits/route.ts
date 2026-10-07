import { registerVisit } from "@/lib/items";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const pathName =
      typeof body?.path === "string" && body.path.length <= 200 ? body.path : "/";
    await registerVisit(pathName);
  } catch {
    // el conteo nunca debe romper la experiencia
  }
  return Response.json({ ok: true });
}
