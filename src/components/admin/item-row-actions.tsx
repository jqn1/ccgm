"use client";

import { Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { toggleAvailabilityAction } from "@/app/admin/actions";
import { DeleteItemButton } from "@/components/admin/delete-item-button";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export function ItemRowActions({
  id,
  title,
  available,
}: {
  id: number;
  title: string;
  available: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle(checked: boolean) {
    startTransition(async () => {
      const res = await toggleAvailabilityAction(id, checked);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(checked ? "Marcado como disponible" : "Marcado como no disponible");
      router.refresh();
    });
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Switch
        checked={available}
        onCheckedChange={toggle}
        disabled={pending}
        aria-label={
          available
            ? `Marcar "${title}" como no disponible`
            : `Marcar "${title}" como disponible`
        }
      />
      <Button variant="ghost" size="icon" asChild aria-label={`Editar ${title}`}>
        <Link href={`/admin/items/${id}`}>
          <Pencil className="size-4" aria-hidden />
        </Link>
      </Button>
      <DeleteItemButton id={id} title={title} disabled={pending} />
    </div>
  );
}
