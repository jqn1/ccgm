import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/cookie-names";

/**
 * En Next.js 16 el antiguo `middleware` se llama `proxy`.
 *
 * Solo es un atajo: redirige al login si no hay cookie de sesión. No valida
 * la firma ni consulta la base, porque en Netlify corre en el edge (sin
 * node:crypto ni conexión a Postgres). La verificación real está en el
 * layout del panel, en cada Server Action y en cada ruta /api protegida
 * (requireSession), así que una cookie falsa no da acceso a nada.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = request.cookies.has(SESSION_COOKIE);

  if (pathname.startsWith("/api/export") || pathname.startsWith("/api/isbn")) {
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (!session) {
      const url = new URL("/admin/login", request.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/export/:path*", "/api/isbn/:path*"],
};
