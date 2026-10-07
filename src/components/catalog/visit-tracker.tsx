"use client";

import { useEffect } from "react";

const FLAG = "ccva-visit-tracked";

export function VisitTracker() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem(FLAG)) return;
      sessionStorage.setItem(FLAG, "1");
    } catch {
      // sessionStorage no disponible: se cuenta igual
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
