import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function AvailabilityBadge({
  available,
  className,
}: {
  available: boolean;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        available
          ? "border-emerald-600/30 bg-emerald-50 text-emerald-800"
          : "border-zinc-300 bg-zinc-100 text-zinc-600",
        className,
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          available ? "bg-emerald-600" : "bg-zinc-400",
        )}
        aria-hidden
      />
      {available ? "Disponible" : "No disponible"}
    </Badge>
  );
}
