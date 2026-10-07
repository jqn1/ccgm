import Link from "next/link";

import { AvailabilityBadge } from "@/components/catalog/availability-badge";
import { CoverImage } from "@/components/catalog/cover-image";
import { Badge } from "@/components/ui/badge";
import type { ItemWithCategory } from "@/lib/items";

export function ItemCard({ item }: { item: ItemWithCategory }) {
  return (
    <Link
      href={`/libro/${item.locationCode}`}
      className="group flex flex-col gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg border bg-muted shadow-sm transition-shadow group-hover:shadow-md">
        <CoverImage
          coverPath={item.coverPath}
          title={item.title}
          sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 220px"
        />
      </div>
      <div className="min-w-0 space-y-1.5">
        <h2 className="line-clamp-2 text-sm font-medium leading-snug group-hover:underline">
          {item.title}
        </h2>
        <p className="line-clamp-1 text-xs text-muted-foreground">{item.authors}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <AvailabilityBadge available={item.available} />
          <Badge variant="secondary" className="capitalize">
            {item.type}
          </Badge>
        </div>
      </div>
    </Link>
  );
}
