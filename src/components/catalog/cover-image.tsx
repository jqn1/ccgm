/* eslint-disable @next/next/no-img-element */
import { BookOpen } from "lucide-react";

import { cn } from "@/lib/utils";

type CoverImageProps = {
  coverPath: string | null;
  title: string;
  className?: string;
  sizes?: string;
  eager?: boolean;
};

export function CoverImage({ coverPath, title, className, eager }: CoverImageProps) {
  if (!coverPath) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-muted text-muted-foreground",
          className,
        )}
        aria-label={`Sin portada: ${title}`}
      >
        <BookOpen className="size-10" aria-hidden />
      </div>
    );
  }

  return (
    <img
      src={`/uploads/${coverPath}`}
      alt={`Portada de ${title}`}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={cn("h-full w-full object-cover", className)}
    />
  );
}
