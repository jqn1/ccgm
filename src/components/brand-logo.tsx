/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

/**
 * Logo de Antu Newen (fondo transparente). Lo genera scripts/brand-assets.mjs
 * a partir de public/brand/antu-newen-original.jpg. Se define la altura con
 * `className` (h-9, h-16…) y el ancho sigue la proporción del logo.
 */
export function BrandLogo({ className, priority = false }: { className?: string; priority?: boolean }) {
  return (
    <img
      src="/brand/antu-newen.png"
      alt="Antu Newen"
      width={441}
      height={258}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      className={cn("h-9 w-auto shrink-0", className)}
    />
  );
}
