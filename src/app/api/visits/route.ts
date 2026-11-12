import { purgeOldVisits, registerVisit } from "@/lib/items";
import { clientIp, RateLimiter } from "@/lib/rate-limit";

// Una visita por IP cada 30 minutos: el contador mide personas, no recargas,
// y nadie puede inflar la métrica del panel con un script.
const visitsByIp = new RateLimiter("visit", 1, 30 * 60 * 1000);

export async function POST(request: Request) {
  try {
    if (!(await visitsByIp.hit(await clientIp()))) {
      return Response.json({ ok: true });
    }
    const body = await request.json();
    const pathName =
      typeof body?.path === "string" &&
      body.path.startsWith("/") &&
      body.path.length <= 200
        ? body.path
        : "/";
    await registerVisit(pathName);
    // de vez en cuando, borra las visitas antiguas para que la tabla no crezca sin límite
    if (Math.random() < 0.01) await purgeOldVisits();
  } catch {
    // el conteo nunca debe romper la experiencia
  }
  return Response.json({ ok: true });
}
