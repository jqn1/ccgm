"use client";

import { LoaderCircle, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import {
  deleteItemAction,
  toggleAvailabilityAction,
} from "@/app/admin/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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

  function remove() {
    startTransition(async () => {
      const res = await deleteItemAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Ejemplar eliminado");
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
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Eliminar ${title}`}
            disabled={pending}
          >
            {pending ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
            ) : (
              <Trash2 className="size-4 text-destructive" aria-hidden />
            )}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este ejemplar?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará <strong>{title}</strong> del catálogo junto con su
              portada. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
