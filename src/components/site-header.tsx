import { Library } from "lucide-react";
import Link from "next/link";

import { SITE } from "@/lib/constants";

export function SiteHeader() {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:py-4">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Library className="size-5" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold leading-tight sm:text-base">
              {SITE.shortName}
            </span>
            <span className="hidden text-xs text-muted-foreground sm:block">
              Catálogo digital · {SITE.location}
            </span>
          </span>
        </Link>
        <Link
          href="/admin"
          className="shrink-0 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Panel de gestión
        </Link>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-muted/40">
      <div className="mx-auto w-full max-w-6xl px-4 py-6 text-xs text-muted-foreground">
        <p>
          {SITE.name} · Lectura presencial en el centro cultural. Catálogo digital
          desarrollado como proyecto Capstone UAI 2026.
        </p>
      </div>
    </footer>
  );
}
