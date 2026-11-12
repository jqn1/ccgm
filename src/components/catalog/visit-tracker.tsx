"use client";

import { useEffect } from "react";

const KEY = "ccan-visit-day";

/** Fecha local (AAAA-MM-DD) para contar una visita por navegador y por día. */
function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Cuenta como máximo una visita por navegador al día. Cada visita contada
 * escribe en la base (y la despierta si estaba suspendida), así que contar
 * por día en vez de por pestaña reduce bastante el consumo de Neon.
 */
export function VisitTracker() {
  useEffect(() => {
    const day = today();
    try {
      if (localStorage.getItem(KEY) === day) return;
      localStorage.setItem(KEY, day);
    } catch {
      // localStorage no disponible (modo privado estricto): se cuenta igual
    }
    void fetch("/api/visits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: "/" }),
      keepalive: true,
    }).catch(() => {
      // el conteo es best-effort, nunca debe molestar al usuario
    });
  }, []);

  return null;
}
